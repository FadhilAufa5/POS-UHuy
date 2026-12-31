<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $code
 * @property string $name
 * @property string|null $description
 * @property string $price_monthly
 * @property string $currency
 * @property int|null $max_outlets
 * @property int|null $max_members
 * @property int|null $max_products
 * @property array<int, string>|null $features
 * @property int $trial_days
 * @property bool $is_active
 * @property bool $is_default
 * @property int $sort_order
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'code',
    'name',
    'description',
    'price_monthly',
    'currency',
    'max_outlets',
    'max_members',
    'max_products',
    'features',
    'trial_days',
    'is_active',
    'is_default',
    'sort_order',
])]
class Plan extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'price_monthly' => 'decimal:2',
            'max_outlets' => 'integer',
            'max_members' => 'integer',
            'max_products' => 'integer',
            'features' => 'array',
            'trial_days' => 'integer',
            'is_active' => 'boolean',
            'is_default' => 'boolean',
            'sort_order' => 'integer',
        ];
    }

    /**
     * @return HasMany<BusinessSubscription, $this>
     */
    public function subscriptions(): HasMany
    {
        return $this->hasMany(BusinessSubscription::class);
    }

    /**
     * @param  Builder<self>  $query
     * @return Builder<self>
     */
    public function scopeActive(Builder $query): Builder
    {
        return $query->where('is_active', true);
    }

    public function limitFor(string $resource): ?int
    {
        return match ($resource) {
            'outlets' => $this->max_outlets,
            'members' => $this->max_members,
            'products' => $this->max_products,
            default => null,
        };
    }

    public function hasFeature(string $feature): bool
    {
        $features = $this->features ?? [];

        return in_array('*', $features, true) || in_array($feature, $features, true);
    }
}
