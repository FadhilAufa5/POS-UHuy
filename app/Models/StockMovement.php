<?php

namespace App\Models;

use App\Enums\StockMovementType;
use App\Models\Concerns\BelongsToBusiness;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;
use LogicException;

/**
 * Append-only audit record for every inventory quantity change.
 *
 * @property int $id
 * @property int $business_id
 * @property int $outlet_id
 * @property int $product_id
 * @property int|null $product_variant_id
 * @property int|null $user_id
 * @property StockMovementType $type
 * @property int $quantity_change
 * @property int $quantity_before
 * @property int $quantity_after
 * @property string|null $unit_cost
 * @property string|null $reference_type
 * @property int|null $reference_id
 * @property string|null $reference_code
 * @property string|null $reason
 * @property string|null $notes
 * @property Carbon|null $created_at
 * @property-read Business $business
 * @property-read Outlet $outlet
 * @property-read Product $product
 * @property-read ProductVariant|null $variant
 * @property-read User|null $user
 */
#[Fillable([
    'business_id',
    'outlet_id',
    'product_id',
    'product_variant_id',
    'user_id',
    'type',
    'quantity_change',
    'quantity_before',
    'quantity_after',
    'unit_cost',
    'reference_type',
    'reference_id',
    'reference_code',
    'reason',
    'notes',
    'created_at',
])]
class StockMovement extends Model
{
    use BelongsToBusiness;

    public const UPDATED_AT = null;

    protected static function booted(): void
    {
        static::updating(static function (): void {
            throw new LogicException('Stock movements are immutable audit records and cannot be updated.');
        });

        static::deleting(static function (): void {
            throw new LogicException('Stock movements are immutable audit records and cannot be deleted.');
        });
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'type' => StockMovementType::class,
            'quantity_change' => 'integer',
            'quantity_before' => 'integer',
            'quantity_after' => 'integer',
            'unit_cost' => 'decimal:2',
            'created_at' => 'datetime',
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

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
