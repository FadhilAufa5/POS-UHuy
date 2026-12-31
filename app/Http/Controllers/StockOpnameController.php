<?php

namespace App\Http\Controllers;

use App\Enums\Permission;
use App\Enums\ProductStatus;
use App\Enums\StockOpnameStatus;
use App\Http\Requests\Inventory\StoreStockOpnameRequest;
use App\Models\InventoryStock;
use App\Models\Outlet;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\StockOpname;
use App\Models\StockOpnameItem;
use App\Services\AuditLogger;
use App\Services\InventoryService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class StockOpnameController extends Controller
{
    public function index(): Response
    {
        Gate::authorize(Permission::InventoryView->value);

        $opnames = StockOpname::query()
            ->with(['outlet:id,name,code', 'creator:id,name', 'completer:id,name'])
            ->withCount('items')
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate(15)
            ->withQueryString()
            ->through(static fn (StockOpname $opname): array => [
                'id' => $opname->id,
                'code' => $opname->code,
                'outlet_name' => $opname->outlet->name,
                'outlet_code' => $opname->outlet->code,
                'status' => $opname->status->value,
                'status_label' => $opname->status->label(),
                'items_count' => $opname->items_count,
                'notes' => $opname->notes,
                'creator_name' => $opname->creator->name ?? 'Sistem',
                'completer_name' => $opname->completer?->name,
                'completed_at' => $opname->completed_at?->toISOString(),
                'created_at' => $opname->created_at?->toISOString(),
            ]);

        return Inertia::render('inventory/opnames/index', [
            'opnames' => $opnames,
            'canManage' => Gate::allows(Permission::InventoryManage->value),
        ]);
    }

    public function create(Request $request): Response
    {
        Gate::authorize(Permission::InventoryManage->value);

        $outlets = Outlet::query()
            ->active()
            ->orderByDesc('is_primary')
            ->orderBy('name')
            ->get(['id', 'name', 'code']);

        $selectedOutletId = $request->integer('outlet_id');
        /** @var Outlet|null $activeOutlet */
        $activeOutlet = $selectedOutletId > 0
            ? $outlets->firstWhere('id', $selectedOutletId)
            : $outlets->first();

        $rows = [];
        if ($activeOutlet !== null) {
            $products = Product::query()
                ->with(['variants' => fn ($q) => $q->where('is_active', true)->orderBy('id')])
                ->where('status', '!=', ProductStatus::Archived->value)
                ->where('track_stock', true)
                ->orderBy('name')
                ->get();

            $stocks = InventoryStock::query()
                ->where('outlet_id', $activeOutlet->id)
                ->get()
                ->keyBy('item_key');

            foreach ($products as $product) {
                if ($product->has_variants && $product->variants->isNotEmpty()) {
                    foreach ($product->variants as $variant) {
                        $itemKey = InventoryStock::makeItemKey($product->id, $variant->id);
                        $stock = $stocks->get($itemKey);
                        $rows[] = [
                            'product_id' => $product->id,
                            'product_variant_id' => $variant->id,
                            'item_key' => $itemKey,
                            'product_name' => $product->name,
                            'variant_name' => $variant->name,
                            'sku' => $variant->sku,
                            'unit' => $product->unit,
                            'system_quantity' => $stock !== null ? $stock->quantity : 0,
                        ];
                    }
                } else {
                    $itemKey = InventoryStock::makeItemKey($product->id, null);
                    $stock = $stocks->get($itemKey);
                    $rows[] = [
                        'product_id' => $product->id,
                        'product_variant_id' => null,
                        'item_key' => $itemKey,
                        'product_name' => $product->name,
                        'variant_name' => null,
                        'sku' => $product->sku,
                        'unit' => $product->unit,
                        'system_quantity' => $stock !== null ? $stock->quantity : 0,
                    ];
                }
            }
        }

        return Inertia::render('inventory/opnames/create', [
            'outlets' => $outlets,
            'activeOutletId' => $activeOutlet?->id,
            'items' => $rows,
        ]);
    }

    public function store(StoreStockOpnameRequest $request, InventoryService $inventory, AuditLogger $audit): RedirectResponse
    {
        $validated = $request->validated();
        $user = $request->user();
        $completeNow = (bool) ($validated['complete_now'] ?? false);

        $opname = DB::transaction(function () use ($validated, $user, $completeNow, $inventory, $audit): StockOpname {
            $outlet = Outlet::query()->findOrFail((int) $validated['outlet_id']);
            $code = $this->generateOpnameCode();

            $opname = StockOpname::create([
                'outlet_id' => $outlet->id,
                'code' => $code,
                'status' => StockOpnameStatus::Draft,
                'notes' => isset($validated['notes']) && is_string($validated['notes']) && trim($validated['notes']) !== ''
                    ? trim($validated['notes'])
                    : null,
                'counted_at' => now(),
                'created_by' => $user?->id,
            ]);

            foreach ($validated['items'] as $row) {
                $product = Product::query()->findOrFail((int) $row['product_id']);
                $variant = ! empty($row['product_variant_id'])
                    ? ProductVariant::query()->where('product_id', $product->id)->findOrFail((int) $row['product_variant_id'])
                    : null;

                $itemKey = InventoryStock::makeItemKey($product->id, $variant?->id);
                $countedQuantity = (int) $row['counted_quantity'];

                if ($completeNow) {
                    $result = $inventory->applyOpnameCount(
                        outlet: $outlet,
                        product: $product,
                        variant: $variant,
                        countedQuantity: $countedQuantity,
                        actor: $user,
                        opnameId: $opname->id,
                        opnameCode: $opname->code,
                        notes: isset($row['notes']) && is_string($row['notes']) ? trim($row['notes']) : null,
                    );

                    $systemQty = $result['system_quantity'];
                    $diff = $result['difference'];
                } else {
                    $stock = InventoryStock::query()
                        ->where('outlet_id', $outlet->id)
                        ->where('item_key', $itemKey)
                        ->first();
                    $systemQty = $stock !== null ? $stock->quantity : 0;
                    $diff = $countedQuantity - $systemQty;
                }

                StockOpnameItem::updateOrCreate(
                    [
                        'stock_opname_id' => $opname->id,
                        'item_key' => $itemKey,
                    ],
                    [
                        'business_id' => $outlet->business_id,
                        'product_id' => $product->id,
                        'product_variant_id' => $variant?->id,
                        'system_quantity' => $systemQty,
                        'counted_quantity' => $countedQuantity,
                        'difference' => $diff,
                        'notes' => isset($row['notes']) && is_string($row['notes']) && trim($row['notes']) !== ''
                            ? trim($row['notes'])
                            : null,
                    ],
                );
            }

            if ($completeNow) {
                $opname->update([
                    'status' => StockOpnameStatus::Completed,
                    'completed_at' => now(),
                    'completed_by' => $user?->id,
                ]);
            }

            $audit->log(
                action: $completeNow ? 'opname.completed' : 'opname.created',
                description: $completeNow
                    ? "Menyelesaikan stok opname {$opname->code} di {$outlet->name}."
                    : "Membuat draf stok opname {$opname->code} di {$outlet->name}.",
                entity: $opname,
                newValues: ['code' => $opname->code, 'status' => $opname->status->value, 'outlet_id' => $outlet->id],
            );

            return $opname;
        });

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => $completeNow
                ? "Stok opname {$opname->code} selesai dan pergerakan stok tercatat."
                : "Draf stok opname {$opname->code} berhasil disimpan.",
        ]);

        return to_route('inventory.opnames.show', $opname);
    }

    public function show(StockOpname $opname): Response
    {
        Gate::authorize(Permission::InventoryView->value);

        $opname->load([
            'outlet:id,name,code',
            'creator:id,name',
            'completer:id,name',
            'items.product:id,name,sku,unit',
            'items.variant:id,name,sku',
        ]);

        return Inertia::render('inventory/opnames/show', [
            'opname' => [
                'id' => $opname->id,
                'code' => $opname->code,
                'outlet_name' => $opname->outlet->name,
                'outlet_code' => $opname->outlet->code,
                'status' => $opname->status->value,
                'status_label' => $opname->status->label(),
                'notes' => $opname->notes,
                'creator_name' => $opname->creator->name ?? 'Sistem',
                'completer_name' => $opname->completer?->name,
                'counted_at' => $opname->counted_at?->toISOString(),
                'completed_at' => $opname->completed_at?->toISOString(),
                'items' => $opname->items->map(static fn (StockOpnameItem $item): array => [
                    'id' => $item->id,
                    'product_name' => $item->product->name,
                    'variant_name' => $item->variant?->name,
                    'sku' => $item->variant !== null ? $item->variant->sku : $item->product->sku,
                    'unit' => $item->product->unit,
                    'system_quantity' => $item->system_quantity,
                    'counted_quantity' => $item->counted_quantity,
                    'difference' => $item->difference,
                    'notes' => $item->notes,
                ])->values()->all(),
            ],
            'canManage' => Gate::allows(Permission::InventoryManage->value),
        ]);
    }

    public function complete(Request $request, StockOpname $opname, InventoryService $inventory, AuditLogger $audit): RedirectResponse
    {
        Gate::authorize(Permission::InventoryManage->value);

        DB::transaction(function () use ($request, $opname, $inventory, $audit): void {
            /** @var StockOpname $locked */
            $locked = StockOpname::query()->with(['outlet', 'items.product', 'items.variant'])->lockForUpdate()->findOrFail($opname->id);

            if ($locked->status !== StockOpnameStatus::Draft) {
                throw ValidationException::withMessages([
                    'opname' => 'Hanya stok opname berstatus draf yang dapat diselesaikan.',
                ]);
            }

            foreach ($locked->items as $item) {
                $result = $inventory->applyOpnameCount(
                    outlet: $locked->outlet,
                    product: $item->product,
                    variant: $item->variant,
                    countedQuantity: $item->counted_quantity,
                    actor: $request->user(),
                    opnameId: $locked->id,
                    opnameCode: $locked->code,
                    notes: $item->notes,
                );

                $item->update([
                    'system_quantity' => $result['system_quantity'],
                    'difference' => $result['difference'],
                ]);
            }

            $locked->update([
                'status' => StockOpnameStatus::Completed,
                'completed_at' => now(),
                'completed_by' => $request->user()?->id,
            ]);

            $audit->log(
                action: 'opname.completed',
                description: "Menyelesaikan stok opname {$locked->code}.",
                entity: $locked,
                oldValues: ['status' => StockOpnameStatus::Draft->value],
                newValues: ['status' => StockOpnameStatus::Completed->value],
            );
        });

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Stok opname {$opname->code} selesai.",
        ]);

        return to_route('inventory.opnames.show', $opname);
    }

    public function cancel(StockOpname $opname, AuditLogger $audit): RedirectResponse
    {
        Gate::authorize(Permission::InventoryManage->value);

        if ($opname->status !== StockOpnameStatus::Draft) {
            throw ValidationException::withMessages([
                'opname' => 'Hanya stok opname berstatus draf yang dapat dibatalkan.',
            ]);
        }

        $opname->update(['status' => StockOpnameStatus::Cancelled]);

        $audit->log(
            action: 'opname.cancelled',
            description: "Membatalkan draf stok opname {$opname->code}.",
            entity: $opname,
            oldValues: ['status' => StockOpnameStatus::Draft->value],
            newValues: ['status' => StockOpnameStatus::Cancelled->value],
        );

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Stok opname {$opname->code} dibatalkan.",
        ]);

        return to_route('inventory.opnames.show', $opname);
    }

    private function generateOpnameCode(): string
    {
        $prefix = 'OPN-'.now()->format('Ymd').'-';

        $latest = StockOpname::query()
            ->where('code', 'like', $prefix.'%')
            ->lockForUpdate()
            ->orderByDesc('code')
            ->value('code');

        $nextNumber = 1;
        if (is_string($latest) && str_starts_with($latest, $prefix)) {
            $suffix = substr($latest, strlen($prefix));
            if (ctype_digit($suffix)) {
                $nextNumber = ((int) $suffix) + 1;
            }
        }

        return $prefix.str_pad((string) $nextNumber, 3, '0', STR_PAD_LEFT);
    }
}
