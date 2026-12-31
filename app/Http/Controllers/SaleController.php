<?php

namespace App\Http\Controllers;

use App\Enums\PaymentMethod;
use App\Enums\Permission;
use App\Models\Outlet;
use App\Models\Sale;
use App\Models\SaleItem;
use App\Support\TenantContext;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class SaleController extends Controller
{
    public function index(Request $request, TenantContext $tenant): Response
    {
        Gate::authorize(Permission::SalesView->value);

        $search = trim($request->string('search')->toString());
        $outletId = $request->integer('outlet_id');
        $paymentMethod = $request->string('payment_method')->toString();

        $sales = Sale::query()
            ->with(['outlet:id,name,code', 'cashier:id,name'])
            ->withCount('items')
            ->when($search !== '', function ($q) use ($search): void {
                $like = '%'.$search.'%';
                $q->where(function ($nested) use ($like): void {
                    $nested->where('invoice_number', 'like', $like)
                        ->orWhere('customer_name', 'like', $like)
                        ->orWhere('payment_reference', 'like', $like);
                });
            })
            ->when($outletId > 0, fn ($q) => $q->where('outlet_id', $outletId))
            ->when(
                in_array($paymentMethod, array_column(PaymentMethod::cases(), 'value'), true),
                fn ($q) => $q->where('payment_method', $paymentMethod),
            )
            ->orderByDesc('sold_at')
            ->orderByDesc('id')
            ->paginate(15)
            ->withQueryString()
            ->through(static fn (Sale $sale): array => [
                'id' => $sale->id,
                'invoice_number' => $sale->invoice_number,
                'outlet_name' => $sale->outlet->name,
                'customer_name' => $sale->customer_name ?? 'Pelanggan Umum',
                'cashier_name' => $sale->cashier->name ?? 'Sistem',
                'items_count' => $sale->items_count,
                'grand_total' => (float) $sale->grand_total,
                'payment_method' => $sale->payment_method->value,
                'payment_method_label' => $sale->payment_method->label(),
                'status' => $sale->status,
                'sold_at' => $sale->sold_at?->toISOString(),
            ]);

        $business = $tenant->businessOrFail();
        $tz = $business->timezone !== '' ? $business->timezone : config('app.timezone', 'UTC');
        $nowLocal = CarbonImmutable::now($tz);

        $todayTotals = Sale::query()
            ->whereBetween('sold_at', [$nowLocal->startOfDay()->utc(), $nowLocal->endOfDay()->utc()])
            ->selectRaw('COUNT(*) as transactions_count, COALESCE(SUM(grand_total), 0) as revenue')
            ->first();

        return Inertia::render('sales/index', [
            'sales' => $sales,
            'outlets' => Outlet::query()->orderByDesc('is_primary')->orderBy('name')->get(['id', 'name', 'code']),
            'paymentMethods' => PaymentMethod::options(),
            'filters' => [
                'search' => $search,
                'outlet_id' => $outletId > 0 ? (string) $outletId : 'all',
                'payment_method' => in_array($paymentMethod, array_column(PaymentMethod::cases(), 'value'), true) ? $paymentMethod : 'all',
            ],
            'summary' => [
                'todayCount' => (int) ($todayTotals?->getAttribute('transactions_count') ?? 0),
                'todayRevenue' => (float) ($todayTotals?->getAttribute('revenue') ?? 0),
                'totalCount' => Sale::query()->count(),
            ],
            'currency' => $business->currency,
            'canOperatePos' => Gate::allows(Permission::PosOperate->value),
        ]);
    }

    public function show(Request $request, Sale $sale, TenantContext $tenant): Response
    {
        Gate::authorize('view', $sale);

        $sale->load(['outlet', 'customer:id,name,phone,email', 'cashier:id,name', 'items']);
        $business = $tenant->businessOrFail();

        return Inertia::render('sales/show', [
            'sale' => $this->serializeSale($sale),
            'business' => [
                'name' => $business->name,
                'address' => $business->address,
                'city' => $business->city,
                'phone' => $business->phone,
                'email' => $business->email,
                'tax_number' => $business->tax_number,
                'currency' => $business->currency,
            ],
            'justCompleted' => $request->boolean('completed'),
            'canOperatePos' => Gate::allows(Permission::PosOperate->value),
        ]);
    }

    public function receipt(Sale $sale, TenantContext $tenant): Response
    {
        Gate::authorize('view', $sale);

        $sale->load(['outlet', 'customer:id,name,phone,email', 'cashier:id,name', 'items']);
        $business = $tenant->businessOrFail();

        return Inertia::render('sales/receipt', [
            'sale' => $this->serializeSale($sale),
            'business' => [
                'name' => $business->name,
                'address' => $business->address,
                'city' => $business->city,
                'phone' => $business->phone,
                'email' => $business->email,
                'tax_number' => $business->tax_number,
                'currency' => $business->currency,
            ],
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function serializeSale(Sale $sale): array
    {
        return [
            'id' => $sale->id,
            'invoice_number' => $sale->invoice_number,
            'status' => $sale->status,
            'outlet' => [
                'name' => $sale->outlet->name,
                'code' => $sale->outlet->code,
                'address' => $sale->outlet->address,
                'city' => $sale->outlet->city,
                'phone' => $sale->outlet->phone,
            ],
            'customer_name' => $sale->customer_name ?? 'Pelanggan Umum',
            'customer_phone' => $sale->customer?->phone,
            'cashier_name' => $sale->cashier->name ?? 'Sistem',
            'subtotal' => (float) $sale->subtotal,
            'discount_type' => $sale->discount_type->value,
            'discount_value' => (float) $sale->discount_value,
            'discount_amount' => (float) $sale->discount_amount,
            'tax_rate' => (float) $sale->tax_rate,
            'tax_amount' => (float) $sale->tax_amount,
            'grand_total' => (float) $sale->grand_total,
            'payment_method' => $sale->payment_method->value,
            'payment_method_label' => $sale->payment_method->label(),
            'payment_reference' => $sale->payment_reference,
            'amount_paid' => (float) $sale->amount_paid,
            'change_amount' => (float) $sale->change_amount,
            'notes' => $sale->notes,
            'sold_at' => $sale->sold_at?->toISOString(),
            'items' => $sale->items->map(static fn (SaleItem $item): array => [
                'id' => $item->id,
                'product_name' => $item->product_name,
                'variant_name' => $item->variant_name,
                'sku' => $item->sku,
                'unit' => $item->unit,
                'unit_price' => (float) $item->unit_price,
                'quantity' => $item->quantity,
                'line_total' => (float) $item->line_total,
            ])->values()->all(),
        ];
    }
}
