<?php

namespace App\Models;

use App\Models\Concerns\BelongsToBusiness;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $business_id
 * @property int $outlet_id
 * @property int $product_id
 * @property int|null $product_variant_id
 * @property string $item_key
 * @property int $quantity
 * @property int $min_stock
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read Business $business
 * @property-read Outlet $outlet
 * @property-read Product $product
 * @property-read ProductVariant|null $variant
 */
#[Fillable([
    'business_id',
    'outlet_id',
    'product_id',
    'product_variant_id',
    'item_key',
    'quantity',
    'min_stock',
])]
class InventoryStock extends Model
{
    use BelongsToBusiness;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'quantity' => 'integer',
            'min_stock' => 'integer',
        ];
    }

    /**
     * @return BelongsTo<Outlet, $this>
     */
    public function outlet(): BelongsTo
    {
        return $this->belongsTo(Outlet::class);
    }

    /**
     * @return BelongsTo<Product, $this>
     */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    /**
     * @return BelongsTo<ProductVariant, $this>
     */
    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'product_variant_id');
    }

    public function isLowStock(): bool
    {
        return $this->quantity <= $this->min_stock;
    }

    public static function makeItemKey(int $productId, ?int $variantId): string
    {
        return 'p:'.$productId.':v:'.($variantId ?? 0);
    }
}
