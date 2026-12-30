<?php

namespace App\Models\Concerns;

use App\Models\Business;
use App\Models\Scopes\BusinessScope;
use App\Support\TenantContext;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use LogicException;

/**
 * @property int $business_id
 *
 * @mixin Model
 */
trait BelongsToBusiness
{
    public static function bootBelongsToBusiness(): void
    {
        static::addGlobalScope(new BusinessScope);

        static::creating(function (Model $model): void {
            $tenant = app(TenantContext::class);

            if ($model->getAttribute('business_id') === null && $tenant->hasBusiness()) {
                $model->setAttribute('business_id', $tenant->businessId());
            }

            if ($tenant->isEnforced()) {
                if (! $tenant->hasBusiness()) {
                    throw new LogicException('Cannot create a business-owned record without an active business context.');
                }

                if ((int) $model->getAttribute('business_id') !== $tenant->businessId()) {
                    throw new LogicException('Cannot create a record for a different business.');
                }
            }
        });

        static::updating(function (Model $model): void {
            $tenant = app(TenantContext::class);

            if ($model->isDirty('business_id') && $tenant->isEnforced()) {
                throw new LogicException('Cannot reassign a record to a different business.');
            }
        });
    }

    /**
     * @return BelongsTo<Business, $this>
     */
    public function business(): BelongsTo
    {
        return $this->belongsTo(Business::class);
    }
}
