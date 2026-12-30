<?php

namespace App\Policies;

use App\Enums\Permission;
use App\Models\Sale;
use App\Models\User;
use App\Support\TenantContext;

class SalePolicy
{
    public function __construct(private readonly TenantContext $tenant) {}

    public function viewAny(User $user): bool
    {
        $business = $this->tenant->business();

        return $business !== null
            && ($user->activeMembershipFor($business)?->hasPermission(Permission::SalesView) ?? false);
    }

    public function view(User $user, Sale $sale): bool
    {
        return $user->activeMembershipFor($sale->business_id)?->hasPermission(Permission::SalesView) ?? false;
    }

    public function create(User $user): bool
    {
        $business = $this->tenant->business();

        return $business !== null
            && ($user->activeMembershipFor($business)?->hasPermission(Permission::PosOperate) ?? false);
    }
}
