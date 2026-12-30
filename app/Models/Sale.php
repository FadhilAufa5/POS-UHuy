<?php

namespace App\Models;

use App\Enums\DiscountType;
use App\Enums\PaymentMethod;
use App\Models\Concerns\BelongsToBusiness;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $business_id
 * @property int $outlet_id
 * @property int|null $customer_id
 * @property int|null $cashier_id
 * @property string $invoice_number
 * @property string $status
 * @property string|null $customer_name
 * @property string $subtotal
 * @property DiscountType $discount_type
 * @property string $discount_value
 * @property string $discount_amount
 * @property string $tax_rate
 * @property string $tax_amount
 * @property string $grand_total
 * @property PaymentMethod $payment_method
 * @property string|null $payment_reference
 * @property string $amount_paid
 * @property string $change_amount
 * @property string|null $notes
 * @property Carbon|null $sold_at
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read Business $business
 * @property-read Outlet $outlet
 * @property-read Customer|null $customer
 * @property-read User|null $cashier
 */
#[Fillable([
    'business_id',
    'outlet_id',
    'customer_id',
    'cashier_id',
    'invoice_number',
    'status',
    'customer_name',
    'subtotal',
    'discount_type',
    'discount_value',
    'discount_amount',
    'tax_rate',
    'tax_amount',
    'grand_total',
    'payment_method',
    'payment_reference',
    'amount_paid',
    'change_amount',
    'notes',
    'sold_at',
])]
class Sale extends Model
{
    use BelongsToBusiness;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'subtotal' => 'decimal:2',
            'discount_type' => DiscountType::class,
            'discount_value' => 'decimal:2',
            'discount_amount' => 'decimal:2',
            'tax_rate' => 'decimal:2',
            'tax_amount' => 'decimal:2',
            'grand_total' => 'decimal:2',
            'payment_method' => PaymentMethod::class,
            'amount_paid' => 'decimal:2',
            'change_amount' => 'decimal:2',
            'sold_at' => 'datetime',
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
     * @return BelongsTo<Customer, $this>
     */
    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function cashier(): BelongsTo
    {
        return $this->belongsTo(User::class, 'cashier_id');
    }

    /**
     * @return HasMany<SaleItem, $this>
     */
    public function items(): HasMany
    {
        return $this->hasMany(SaleItem::class)->orderBy('id');
    }
}
