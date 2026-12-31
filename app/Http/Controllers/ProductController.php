<?php

namespace App\Http\Controllers;

use App\Enums\ProductStatus;
use App\Enums\StockMovementType;
use App\Http\Requests\Catalog\StoreProductRequest;
use App\Http\Requests\Catalog\UpdateProductRequest;
use App\Models\Category;
use App\Models\InventoryStock;
use App\Models\Outlet;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Services\AuditLogger;
use App\Services\InventoryService;
use App\Services\SubscriptionService;
use App\Support\MoneyMath;
use App\Support\TenantContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Throwable;

class ProductController extends Controller
{
    public function index(Request $request, TenantContext $tenant): Response
    {
        Gate::authorize('viewAny', Product::class);

        $search = trim($request->string('search')->toString());
        $categoryId = $request->integer('category_id');
        $status = $request->string('status')->toString();

        $products = Product::query()
            ->with(['category:id,name', 'variants:id,product_id,name,sku,selling_price,is_active'])
            ->withSum('inventoryStocks as total_stock', 'quantity')
            ->when($search !== '', function ($query) use ($search): void {
                $like = '%'.$search.'%';
                $query->where(function ($nested) use ($like): void {
                    $nested->where('name', 'like', $like)
                        ->orWhere('sku', 'like', $like)
                        ->orWhere('barcode', 'like', $like)
                        ->orWhereHas('variants', function ($vq) use ($like): void {
                            $vq->where('sku', 'like', $like)
                                ->orWhere('barcode', 'like', $like)
                                ->orWhere('name', 'like', $like);
                        });
                });
            })
            ->when($categoryId > 0, fn ($query) => $query->where('category_id', $categoryId))
            ->when(
                in_array($status, array_column(ProductStatus::cases(), 'value'), true),
                fn ($query) => $query->where('status', $status),
                fn ($query) => $query->where('status', '!=', ProductStatus::Archived->value),
            )
            ->orderBy('name')
            ->orderBy('id')
            ->paginate(12)
            ->withQueryString()
            ->through(static fn (Product $product): array => [
                'id' => $product->id,
                'name' => $product->name,
                'sku' => $product->sku,
                'barcode' => $product->barcode,
                'category_name' => $product->category?->name,
                'image_url' => $product->imageUrl(),
                'cost_price' => (float) $product->cost_price,
                'selling_price' => (float) $product->selling_price,
                'unit' => $product->unit,
                'status' => $product->status->value,
                'status_label' => $product->status->label(),
                'track_stock' => $product->track_stock,
                'has_variants' => $product->has_variants,
                'variants_count' => $product->variants->count(),
                'min_stock' => $product->min_stock,
                'total_stock' => (int) ($product->getAttribute('total_stock') ?? 0),
            ]);

        $business = $tenant->businessOrFail();

        return Inertia::render('products/index', [
            'products' => $products,
            'categories' => Category::query()
                ->orderBy('name')
                ->get(['id', 'name']),
            'filters' => [
                'search' => $search,
                'category_id' => $categoryId > 0 ? (string) $categoryId : 'all',
                'status' => in_array($status, [...array_column(ProductStatus::cases(), 'value'), 'all'], true)
                    ? $status
                    : 'open',
            ],
            'summary' => [
                'total' => Product::query()->count(),
                'active' => Product::query()->where('status', ProductStatus::Active->value)->count(),
                'draft' => Product::query()->where('status', ProductStatus::Draft->value)->count(),
                'archived' => Product::query()->where('status', ProductStatus::Archived->value)->count(),
            ],
            'currency' => $business->currency,
            'canManage' => $request->user()?->can('create', Product::class) ?? false,
        ]);
    }

    public function create(TenantContext $tenant): Response
    {
        Gate::authorize('create', Product::class);

        $business = $tenant->businessOrFail();

        return Inertia::render('products/form', [
            'mode' => 'create',
            'product' => null,
            'categories' => Category::query()
                ->active()
                ->orderBy('name')
                ->get(['id', 'name']),
            'outlets' => Outlet::query()
                ->active()
                ->orderByDesc('is_primary')
                ->orderBy('name')
                ->get(['id', 'name', 'code', 'is_primary']),
            'currency' => $business->currency,
            'units' => $this->unitOptions(),
        ]);
    }

    public function store(
        StoreProductRequest $request,
        TenantContext $tenant,
        InventoryService $inventory,
        SubscriptionService $subscriptions,
        AuditLogger $audit,
    ): RedirectResponse {
        $validated = $request->validated();
        $business = $tenant->businessOrFail();
        $subscriptions->assertWithinLimit($business, 'products', 'name');
        $user = $request->user();

        $imagePath = null;
        if ($request->hasFile('image')) {
            $stored = $request->file('image')->store("products/{$business->id}", 'public');
            $imagePath = $stored !== false ? $stored : null;
        }

        try {
            $product = DB::transaction(function () use ($validated, $imagePath, $user, $inventory, $audit): Product {
                $hasVariants = (bool) ($validated['has_variants'] ?? false);
                $trackStock = array_key_exists('track_stock', $validated) ? (bool) $validated['track_stock'] : true;
                $minStock = (int) ($validated['min_stock'] ?? 5);

                $product = Product::create([
                    'category_id' => $validated['category_id'] ?? null,
                    'name' => trim((string) $validated['name']),
                    'sku' => (string) $validated['sku'],
                    'barcode' => $this->nullableTrim($validated['barcode'] ?? null),
                    'description' => $this->nullableTrim($validated['description'] ?? null),
                    'image_path' => $imagePath ?: null,
                    'cost_price' => MoneyMath::fromCents(MoneyMath::toCents($validated['cost_price'])),
                    'selling_price' => MoneyMath::fromCents(MoneyMath::toCents($validated['selling_price'])),
                    'unit' => trim((string) $validated['unit']),
                    'status' => (string) $validated['status'],
                    'track_stock' => $trackStock,
                    'has_variants' => $hasVariants,
                    'min_stock' => $minStock,
                ]);

                $targetOutlet = ! empty($validated['initial_outlet_id'])
                    ? Outlet::query()->find((int) $validated['initial_outlet_id'])
                    : Outlet::query()->orderByDesc('is_primary')->orderBy('id')->first();

                if ($hasVariants && ! empty($validated['variants']) && is_array($validated['variants'])) {
                    foreach ($validated['variants'] as $variantData) {
                        $variant = ProductVariant::create([
                            'product_id' => $product->id,
                            'name' => trim((string) $variantData['name']),
                            'sku' => (string) $variantData['sku'],
                            'barcode' => $this->nullableTrim($variantData['barcode'] ?? null),
                            'cost_price' => MoneyMath::fromCents(MoneyMath::toCents($variantData['cost_price'])),
                            'selling_price' => MoneyMath::fromCents(MoneyMath::toCents($variantData['selling_price'])),
                            'min_stock' => (int) ($variantData['min_stock'] ?? $minStock),
                            'is_active' => array_key_exists('is_active', $variantData) ? (bool) $variantData['is_active'] : true,
                        ]);

                        if ($trackStock && $targetOutlet !== null) {
                            $inventory->ensureStockRow($targetOutlet, $product, $variant);
                        }
                    }
                } elseif ($trackStock && $targetOutlet !== null) {
                    $initialStock = (int) ($validated['initial_stock'] ?? 0);
                    $stock = $inventory->ensureStockRow($targetOutlet, $product, null);
                    $stock->forceFill(['min_stock' => $minStock])->save();

                    if ($initialStock > 0) {
                        $inventory->stockIn(
                            outlet: $targetOutlet,
                            product: $product,
                            variant: null,
                            quantity: $initialStock,
                            actor: $user,
                            unitCost: $product->cost_price,
                            reason: 'Stok awal saat pembuatan produk',
                            type: StockMovementType::OpeningStock,
                        );
                    }
                }

                $audit->log(
                    action: 'product.created',
                    description: "Membuat produk {$product->name} ({$product->sku}).",
                    entity: $product,
                    newValues: [
                        'name' => $product->name,
                        'sku' => $product->sku,
                        'selling_price' => $product->selling_price,
                        'status' => $product->status->value,
                    ],
                );

                return $product;
            });
        } catch (Throwable $exception) {
            if ($imagePath !== null) {
                Storage::disk('public')->delete($imagePath);
            }

            throw $exception;
        }

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Produk {$product->name} berhasil dibuat.",
        ]);

        return to_route('products.index');
    }

    public function edit(Product $product, TenantContext $tenant): Response
    {
        Gate::authorize('update', $product);

        $product->load('variants');
        $business = $tenant->businessOrFail();

        return Inertia::render('products/form', [
            'mode' => 'edit',
            'product' => [
                'id' => $product->id,
                'category_id' => $product->category_id,
                'name' => $product->name,
                'sku' => $product->sku,
                'barcode' => $product->barcode ?? '',
                'description' => $product->description ?? '',
                'image_url' => $product->imageUrl(),
                'cost_price' => (string) $product->cost_price,
                'selling_price' => (string) $product->selling_price,
                'unit' => $product->unit,
                'status' => $product->status->value,
                'track_stock' => $product->track_stock,
                'has_variants' => $product->has_variants,
                'min_stock' => $product->min_stock,
                'variants' => $product->variants->map(static fn (ProductVariant $variant): array => [
                    'id' => $variant->id,
                    'name' => $variant->name,
                    'sku' => $variant->sku,
                    'barcode' => $variant->barcode ?? '',
                    'cost_price' => (string) $variant->cost_price,
                    'selling_price' => (string) $variant->selling_price,
                    'min_stock' => $variant->min_stock,
                    'is_active' => $variant->is_active,
                ])->values()->all(),
            ],
            'categories' => Category::query()
                ->orderBy('name')
                ->get(['id', 'name']),
            'outlets' => [],
            'currency' => $business->currency,
            'units' => $this->unitOptions(),
        ]);
    }

    public function update(
        UpdateProductRequest $request,
        Product $product,
        TenantContext $tenant,
        InventoryService $inventory,
        AuditLogger $audit,
    ): RedirectResponse {
        $validated = $request->validated();
        $business = $tenant->businessOrFail();

        $oldImagePath = $product->image_path;
        $newImagePath = $oldImagePath;
        $uploadedNewPath = null;
        $oldValues = [
            'name' => $product->name,
            'sku' => $product->sku,
            'cost_price' => $product->cost_price,
            'selling_price' => $product->selling_price,
            'status' => $product->status->value,
        ];

        if ($request->boolean('remove_image')) {
            $newImagePath = null;
        }

        if ($request->hasFile('image')) {
            $stored = $request->file('image')->store("products/{$business->id}", 'public');
            if ($stored !== false) {
                $uploadedNewPath = $stored;
                $newImagePath = $stored;
            }
        }

        try {
            DB::transaction(function () use ($validated, $product, $newImagePath, $inventory, $audit, $oldValues): void {
                $hasVariants = (bool) ($validated['has_variants'] ?? false);
                $status = ProductStatus::from((string) $validated['status']);
                $trackStock = array_key_exists('track_stock', $validated) ? (bool) $validated['track_stock'] : $product->track_stock;
                $minStock = (int) ($validated['min_stock'] ?? $product->min_stock);

                $product->update([
                    'category_id' => $validated['category_id'] ?? null,
                    'name' => trim((string) $validated['name']),
                    'sku' => (string) $validated['sku'],
                    'barcode' => $this->nullableTrim($validated['barcode'] ?? null),
                    'description' => $this->nullableTrim($validated['description'] ?? null),
                    'image_path' => $newImagePath,
                    'cost_price' => MoneyMath::fromCents(MoneyMath::toCents($validated['cost_price'])),
                    'selling_price' => MoneyMath::fromCents(MoneyMath::toCents($validated['selling_price'])),
                    'unit' => trim((string) $validated['unit']),
                    'status' => $status,
                    'archived_at' => $status === ProductStatus::Archived ? ($product->archived_at ?? now()) : null,
                    'track_stock' => $trackStock,
                    'has_variants' => $hasVariants,
                    'min_stock' => $minStock,
                ]);

                if ($hasVariants && ! empty($validated['variants']) && is_array($validated['variants'])) {
                    $keptIds = [];
                    $primaryOutlet = Outlet::query()->orderByDesc('is_primary')->orderBy('id')->first();

                    foreach ($validated['variants'] as $variantData) {
                        $variantId = isset($variantData['id']) && $variantData['id'] !== '' ? (int) $variantData['id'] : null;

                        if ($variantId !== null) {
                            $existing = $product->variants()->whereKey($variantId)->first();
                            if ($existing !== null) {
                                $existing->update([
                                    'name' => trim((string) $variantData['name']),
                                    'sku' => (string) $variantData['sku'],
                                    'barcode' => $this->nullableTrim($variantData['barcode'] ?? null),
                                    'cost_price' => MoneyMath::fromCents(MoneyMath::toCents($variantData['cost_price'])),
                                    'selling_price' => MoneyMath::fromCents(MoneyMath::toCents($variantData['selling_price'])),
                                    'min_stock' => (int) ($variantData['min_stock'] ?? $minStock),
                                    'is_active' => array_key_exists('is_active', $variantData) ? (bool) $variantData['is_active'] : true,
                                ]);
                                $keptIds[] = $existing->id;

                                continue;
                            }
                        }

                        $created = ProductVariant::create([
                            'product_id' => $product->id,
                            'name' => trim((string) $variantData['name']),
                            'sku' => (string) $variantData['sku'],
                            'barcode' => $this->nullableTrim($variantData['barcode'] ?? null),
                            'cost_price' => MoneyMath::fromCents(MoneyMath::toCents($variantData['cost_price'])),
                            'selling_price' => MoneyMath::fromCents(MoneyMath::toCents($variantData['selling_price'])),
                            'min_stock' => (int) ($variantData['min_stock'] ?? $minStock),
                            'is_active' => array_key_exists('is_active', $variantData) ? (bool) $variantData['is_active'] : true,
                        ]);
                        $keptIds[] = $created->id;

                        if ($trackStock && $primaryOutlet !== null) {
                            $inventory->ensureStockRow($primaryOutlet, $product, $created);
                        }
                    }

                    // Deactivate removed variants rather than deleting them so history remains intact.
                    $product->variants()->whereNotIn('id', $keptIds)->update(['is_active' => false]);
                }

                if (! $hasVariants && $trackStock) {
                    InventoryStock::query()
                        ->where('product_id', $product->id)
                        ->whereNull('product_variant_id')
                        ->update(['min_stock' => $minStock]);
                }

                $audit->log(
                    action: 'product.updated',
                    description: "Memperbarui produk {$product->name} ({$product->sku}).",
                    entity: $product,
                    oldValues: $oldValues,
                    newValues: [
                        'name' => $product->name,
                        'sku' => $product->sku,
                        'cost_price' => $product->cost_price,
                        'selling_price' => $product->selling_price,
                        'status' => $product->status->value,
                    ],
                );
            });
        } catch (Throwable $exception) {
            if ($uploadedNewPath !== null) {
                Storage::disk('public')->delete($uploadedNewPath);
            }

            throw $exception;
        }

        if ($oldImagePath !== null && $oldImagePath !== $newImagePath) {
            Storage::disk('public')->delete($oldImagePath);
        }

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Produk {$product->name} berhasil diperbarui.",
        ]);

        return to_route('products.index');
    }

    public function archive(Product $product, AuditLogger $audit): RedirectResponse
    {
        Gate::authorize('delete', $product);

        $product->update([
            'status' => ProductStatus::Archived,
            'archived_at' => now(),
        ]);

        $audit->log(
            action: 'product.archived',
            description: "Mengarsipkan produk {$product->name} ({$product->sku}).",
            entity: $product,
            newValues: ['status' => ProductStatus::Archived->value],
        );

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Produk {$product->name} berhasil diarsipkan.",
        ]);

        return to_route('products.index');
    }

    public function restore(Product $product, AuditLogger $audit): RedirectResponse
    {
        Gate::authorize('update', $product);

        $product->update([
            'status' => ProductStatus::Active,
            'archived_at' => null,
        ]);

        $audit->log(
            action: 'product.restored',
            description: "Memulihkan produk {$product->name} ({$product->sku}).",
            entity: $product,
            newValues: ['status' => ProductStatus::Active->value],
        );

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Produk {$product->name} berhasil dipulihkan.",
        ]);

        return to_route('products.index');
    }

    /**
     * @return array<int, string>
     */
    private function unitOptions(): array
    {
        return ['pcs', 'box', 'pack', 'bottle', 'cup', 'kg', 'gram', 'liter', 'set', 'unit'];
    }

    private function nullableTrim(mixed $value): ?string
    {
        if (! is_string($value)) {
            return null;
        }

        $trimmed = trim($value);

        return $trimmed === '' ? null : $trimmed;
    }
}
