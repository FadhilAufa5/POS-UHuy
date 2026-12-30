<?php

namespace App\Models\Scopes;

use App\Support\TenantContext;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Scope;

/**
 * @implements Scope<Model>
 */
class BusinessScope implements Scope
{
    /**
     * Apply the tenant scope to a given Eloquent query builder.
     *
     * @param  Builder<covariant Model>  $builder
     */
    public function apply(Builder $builder, Model $model): void
    {
        $tenant = app(TenantContext::class);

        if ($tenant->hasBusiness()) {
            $builder->where($model->qualifyColumn('business_id'), $tenant->businessId());

            return;
        }

        if ($tenant->isEnforced()) {
            $builder->whereRaw('1 = 0');
        }
    }
}
