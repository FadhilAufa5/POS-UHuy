<?php

namespace App\Http\Controllers;

use App\Actions\Pos\CreateSaleAction;
use App\Enums\PaymentMethod;
use App\Enums\Permission;
use App\Enums\ProductStatus;
use App\Http\Requests\Pos\CheckoutRequest;
use App\Models\Category;
use App\Models\Customer;
use App\Models\InventoryStock;
use App\Models\Outlet;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Support\TenantContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class PosController extends Controller
{
    public function index(Request $request, TenantContext $tenant): Response
    {
        Gate::authorize(Permission::PosOperate->value);

        $business = $tenant->businessOrFail();

        $outlets = Outlet::query()
            ->active()
            ->orderByDesc('is_primary')
            ->orderBy('name')
            ->get(['id', 'name', 'code', 'is_primary']);

        $requestedOutletId = $request->integer('outlet_id');
        /** @var Outlet|null $activeOutlet */
        $activeOutlet = $requestedOutletId > 0
            ? $outlets->firstWhere('id', $requestedOutletId)
            : $outlets->first();

        $stocksByKey = $activeOutlet !== null
            ? InventoryStock::query()
                ->where('outlet_id', $activeOutlet->id)
                ->pluck('quantity', 'item_key')
            : collect();

        $products = Product::query()
            ->with([
                'category:id,name',
                'variants' => fn ($q) => $q->where('is_active', true)->orderBy('id'),
            ])
            ->where('status', ProductStatus::Active->value)
            ->orderBy('name')
            ->get()
            ->map(static function (Product $product) use ($stocksByKey): array {
                $variants = $product->variants->map(static function (ProductVariant $variant) use ($product, $stocksByKey): array {
                    $key = InventoryStock::makeItemKey($product->id, $variant->id);

                    return [
                        'id' => $variant->id,
                        'name' => $variant->name,
                        'sku' => $variant->sku,
                        'barcode' => $variant->barcode,
                        'selling_price' => (float) $variant->selling_price,
                        'stock' => $product->track_stock ? (int) ($stocksByKey[$key] ?? 0) : null,
                    ];
                })->values()->all();

                $simpleKey = InventoryStock::makeItemKey($product->id, null);

                return [
                    'id' => $product->id,
                    'category_id' => $product->category_id,
                    'category_name' => $product->category?->name,
                    'name' => $product->name,
                    'sku' => $product->sku,
                    'barcode' => $product->barcode,
                    'image_url' => $product->imageUrl(),
                    'selling_price' => (float) $product->selling_price,
                    'unit' => $product->unit,
                    'track_stock' => $product->track_stock,
                    'has_variants' => $product->has_variants && count($variants) > 0,
                    'stock' => $product->track_stock ? (int) ($stocksByKey[$simpleKey] ?? 0) : null,
                    'variants' => $variants,
                ];
            })
            ->values()
            ->all();

        $categories = Category::query()
            ->active()
            ->orderBy('name')
            ->get(['id', 'name']);

        $customers = Customer::query()
            ->active()
            ->orderBy('name')
            ->get(['id', 'name', 'phone', 'email']);

        return Inertia::render('pos/index', [
            'business' => [
                'name' => $business->name,
                'currency' => $business->currency,
                'tax_rate' => (float) $business->tax_rate,
            ],
            'outlets' => $outlets,
            'activeOutletId' => $activeOutlet?->id,
            'categories' => $categories,
            'products' => $products,
            'customers' => $customers,
            'paymentMethods' => PaymentMethod::options(),
            'canCreateCustomer' => Gate::allows(Permission::CustomersManage->value),
        ]);
    }

    public function checkout(
        CheckoutRequest $request,
        TenantContext $tenant,
        CreateSaleAction $createSale,
    ): RedirectResponse {
        $sale = $createSale->handle(
            business: $tenant->businessOrFail(),
            cashier: $request->user(),
            payload: $request->validated(),
        );

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Transaksi {$sale->invoice_number} berhasil diselesaikan.",
        ]);

        return to_route('sales.show', ['sale' => $sale->id, 'completed' => 1]);
    }
}
