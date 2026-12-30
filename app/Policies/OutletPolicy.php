<?php

namespace App\Policies;

use App\Enums\Permission;
use App\Models\Outlet;
use App\Models\User;
use App\Support\TenantContext;

class OutletPolicy
{
    public function __construct(private readonly TenantContext $tenant) {}

    public function viewAny(User $user): bool
    {
        $business = $this->tenant->business();

        if ($business === null) {
            return false;
        }

        return $user->activeMembershipFor($business)?->hasPermission(Permission::OutletsView) ?? false;
    }

    public function view(User $user, Outlet $outlet): bool
    {
        return $user->activeMembershipFor($outlet->business_id)?->hasPermission(Permission::OutletsView) ?? false;
    }

    public function create(User $user): bool
    {
        $business = $this->tenant->business();

        if ($business === null) {
            return false;
        }

        return $user->activeMembershipFor($business)?->hasPermission(Permission::OutletsManage) ?? false;
    }

    public function update(User $user, Outlet $outlet): bool
    {
        return $user->activeMembershipFor($outlet->business_id)?->hasPermission(Permission::OutletsManage) ?? false;
    }

    public function delete(User $user, Outlet $outlet): bool
    {
        return $user->activeMembershipFor($outlet->business_id)?->hasPermission(Permission::OutletsManage) ?? false;
    }
}
