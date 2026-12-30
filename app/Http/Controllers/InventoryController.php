<?php

namespace App\Http\Controllers;

use App\Enums\Permission;
use App\Enums\ProductStatus;
use App\Enums\StockMovementType;
use App\Http\Requests\Inventory\StockAdjustmentRequest;
use App\Http\Requests\Inventory\StockInRequest;
use App\Models\InventoryStock;
use App\Models\Outlet;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\StockMovement;
use App\Services\InventoryService;
use App\Support\TenantContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class InventoryController extends Controller
{
    public function index(Request $request, TenantContext $tenant, InventoryService $inventory): Response
    {
        Gate::authorize(Permission::InventoryView->value);

        $outlets = Outlet::query()
            ->orderByDesc('is_primary')
            ->orderBy('name')
            ->get(['id', 'name', 'code', 'is_primary', 'is_active']);

        $selectedOutletId = $request->integer('outlet_id');
        /** @var Outlet|null $activeOutlet */
        $activeOutlet = $selectedOutletId > 0
            ? $outlets->firstWhere('id', $selectedOutletId)
            : $outlets->first();

        $search = trim($request->string('search')->toString());
        $filter = $request->string('filter')->toString();

        $catalogItems = [];
        $summary = [
            'totalSkus' => 0,
            'totalUnits' => 0,
            'lowStockCount' => 0,
            'outOfStockCount' => 0,
        ];

        if ($activeOutlet !== null) {
            $products = Product::query()
                ->with(['category:id,name', 'variants' => fn ($q) => $q->where('is_active', true)->orderBy('id')])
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
                        /** @var InventoryStock|null $stock */
                        $stock = $stocks->get($itemKey);
                        $qty = $stock !== null ? $stock->quantity : 0;
                        $minStock = $stock !== null ? $stock->min_stock : $variant->min_stock;
                        $isLow = $qty <= $minStock;

                        $summary['totalSkus']++;
                        $summary['totalUnits'] += $qty;
                        if ($qty <= 0) {
                            $summary['outOfStockCount']++;
                        }
                        if ($isLow) {
                            $summary['lowStockCount']++;
                        }

                        $catalogItems[] = [
                            'stock_id' => $stock?->id,
                            'outlet_id' => $activeOutlet->id,
                            'product_id' => $product->id,
                            'product_variant_id' => $variant->id,
                            'item_key' => $itemKey,
                            'product_name' => $product->name,
                            'variant_name' => $variant->name,
                            'sku' => $variant->sku,
                            'category_name' => $product->category?->name,
                            'unit' => $product->unit,
                            'cost_price' => (float) $variant->cost_price,
                            'quantity' => $qty,
                            'min_stock' => $minStock,
                            'is_low_stock' => $isLow,
                        ];
                    }
                } else {
                    $itemKey = InventoryStock::makeItemKey($product->id, null);
                    /** @var InventoryStock|null $stock */
                    $stock = $stocks->get($itemKey);
                    $qty = $stock !== null ? $stock->quantity : 0;
                    $minStock = $stock !== null ? $stock->min_stock : $product->min_stock;
                    $isLow = $qty <= $minStock;

                    $summary['totalSkus']++;
                    $summary['totalUnits'] += $qty;
                    if ($qty <= 0) {
                        $summary['outOfStockCount']++;
                    }
                    if ($isLow) {
                        $summary['lowStockCount']++;
                    }

                    $catalogItems[] = [
                        'stock_id' => $stock?->id,
                        'outlet_id' => $activeOutlet->id,
                        'product_id' => $product->id,
                        'product_variant_id' => null,
                        'item_key' => $itemKey,
                        'product_name' => $product->name,
                        'variant_name' => null,
                        'sku' => $product->sku,
                        'category_name' => $product->category?->name,
                        'unit' => $product->unit,
                        'cost_price' => (float) $product->cost_price,
                        'quantity' => $qty,
                        'min_stock' => $minStock,
                        'is_low_stock' => $isLow,
                    ];
                }
            }
        }

        $filteredItems = array_values(array_filter(
            $catalogItems,
            static function (array $item) use ($search, $filter): bool {
                if ($filter === 'low_stock' && ! $item['is_low_stock']) {
                    return false;
                }
                if ($filter === 'out_of_stock' && $item['quantity'] > 0) {
                    return false;
                }
                if ($search !== '') {
                    $needle = mb_strtolower($search);
                    $haystack = mb_strtolower($item['product_name'].' '.($item['variant_name'] ?? '').' '.$item['sku']);
                    if (! str_contains($haystack, $needle)) {
                        return false;
                    }
                }

                return true;
            },
        ));

        return Inertia::render('inventory/index', [
            'outlets' => $outlets,
            'activeOutletId' => $activeOutlet?->id,
            'items' => $filteredItems,
            'summary' => $summary,
            'filters' => [
                'search' => $search,
                'filter' => in_array($filter, ['low_stock', 'out_of_stock'], true) ? $filter : 'all',
            ],
            'currency' => $tenant->businessOrFail()->currency,
            'canManage' => Gate::allows(Permission::InventoryManage->value),
        ]);
    }

    public function stockIn(StockInRequest $request, InventoryService $inventory): RedirectResponse
    {
        $validated = $request->validated();

        $outlet = Outlet::query()->findOrFail((int) $validated['outlet_id']);
        $product = Product::query()->findOrFail((int) $validated['product_id']);
        $variant = ! empty($validated['product_variant_id'])
            ? ProductVariant::query()->where('product_id', $product->id)->findOrFail((int) $validated['product_variant_id'])
            : null;

        if (! $product->track_stock) {
            throw ValidationException::withMessages([
                'product_id' => 'Stock tracking is disabled for this product.',
            ]);
        }

        $movement = $inventory->stockIn(
            outlet: $outlet,
            product: $product,
            variant: $variant,
            quantity: (int) $validated['quantity'],
            actor: $request->user(),
            unitCost: isset($validated['unit_cost']) && $validated['unit_cost'] !== '' ? (string) $validated['unit_cost'] : null,
            reason: isset($validated['reason']) && is_string($validated['reason']) && trim($validated['reason']) !== ''
                ? trim($validated['reason'])
                : 'Stock received',
            notes: isset($validated['notes']) && is_string($validated['notes']) && trim($validated['notes']) !== ''
                ? trim($validated['notes'])
                : null,
            referenceCode: isset($validated['reference_code']) && is_string($validated['reference_code']) && trim($validated['reference_code']) !== ''
                ? trim($validated['reference_code'])
                : null,
        );

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Added {$movement->quantity_change} unit(s). New balance: {$movement->quantity_after}.",
        ]);

        return to_route('inventory.index', ['outlet_id' => $outlet->id]);
    }

    public function adjust(StockAdjustmentRequest $request, InventoryService $inventory): RedirectResponse
    {
        $validated = $request->validated();

        $outlet = Outlet::query()->findOrFail((int) $validated['outlet_id']);
        $product = Product::query()->findOrFail((int) $validated['product_id']);
        $variant = ! empty($validated['product_variant_id'])
            ? ProductVariant::query()->where('product_id', $product->id)->findOrFail((int) $validated['product_variant_id'])
            : null;

        if (! $product->track_stock) {
            throw ValidationException::withMessages([
                'product_id' => 'Stock tracking is disabled for this product.',
            ]);
        }

        $movement = $inventory->adjust(
            outlet: $outlet,
            product: $product,
            variant: $variant,
            quantityChange: (int) $validated['quantity_change'],
            actor: $request->user(),
            reason: trim((string) $validated['reason']),
            notes: isset($validated['notes']) && is_string($validated['notes']) && trim($validated['notes']) !== ''
                ? trim($validated['notes'])
                : null,
        );

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Stock adjusted to {$movement->quantity_after}.",
        ]);

        return to_route('inventory.index', ['outlet_id' => $outlet->id]);
    }

    public function updateMinStock(Request $request, InventoryService $inventory): RedirectResponse
    {
        Gate::authorize(Permission::InventoryManage->value);

        $validated = $request->validate([
            'outlet_id' => ['required', 'integer'],
            'product_id' => ['required', 'integer'],
            'product_variant_id' => ['nullable', 'integer'],
            'min_stock' => ['required', 'integer', 'min:0', 'max:1000000'],
        ]);

        $outlet = Outlet::query()->findOrFail((int) $validated['outlet_id']);
        $product = Product::query()->findOrFail((int) $validated['product_id']);
        $variant = ! empty($validated['product_variant_id'])
            ? ProductVariant::query()->where('product_id', $product->id)->findOrFail((int) $validated['product_variant_id'])
            : null;

        $stock = $inventory->ensureStockRow($outlet, $product, $variant);
        $stock->update(['min_stock' => (int) $validated['min_stock']]);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Minimum stock updated to {$stock->min_stock}.",
        ]);

        return to_route('inventory.index', ['outlet_id' => $outlet->id]);
    }

    public function movements(Request $request): Response
    {
        Gate::authorize(Permission::InventoryView->value);

        $outletId = $request->integer('outlet_id');
        $type = $request->string('type')->toString();
        $search = trim($request->string('search')->toString());

        $movements = StockMovement::query()
            ->with([
                'outlet:id,name,code',
                'product:id,name,sku,unit',
                'variant:id,name,sku',
                'user:id,name',
            ])
            ->when($outletId > 0, fn ($q) => $q->where('outlet_id', $outletId))
            ->when(
                in_array($type, array_column(StockMovementType::cases(), 'value'), true),
                fn ($q) => $q->where('type', $type),
            )
            ->when($search !== '', function ($q) use ($search): void {
                $like = '%'.$search.'%';
                $q->where(function ($nested) use ($like): void {
                    $nested->where('reason', 'like', $like)
                        ->orWhere('reference_code', 'like', $like)
                        ->orWhereHas('product', fn ($pq) => $pq->where('name', 'like', $like)->orWhere('sku', 'like', $like));
                });
            })
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate(20)
            ->withQueryString()
            ->through(static fn (StockMovement $movement): array => [
                'id' => $movement->id,
                'outlet_name' => $movement->outlet->name,
                'outlet_code' => $movement->outlet->code,
                'product_name' => $movement->product->name,
                'variant_name' => $movement->variant?->name,
                'sku' => $movement->variant !== null ? $movement->variant->sku : $movement->product->sku,
                'unit' => $movement->product->unit,
                'user_name' => $movement->user->name ?? 'System',
                'type' => $movement->type->value,
                'type_label' => $movement->type->label(),
                'quantity_change' => $movement->quantity_change,
                'quantity_before' => $movement->quantity_before,
                'quantity_after' => $movement->quantity_after,
                'reference_code' => $movement->reference_code,
                'reason' => $movement->reason,
                'notes' => $movement->notes,
                'created_at' => $movement->created_at?->toISOString(),
            ]);

        return Inertia::render('inventory/movements', [
            'movements' => $movements,
            'outlets' => Outlet::query()->orderByDesc('is_primary')->orderBy('name')->get(['id', 'name', 'code']),
            'movementTypes' => StockMovementType::options(),
            'filters' => [
                'outlet_id' => $outletId > 0 ? (string) $outletId : 'all',
                'type' => in_array($type, array_column(StockMovementType::cases(), 'value'), true) ? $type : 'all',
                'search' => $search,
            ],
        ]);
    }
}
