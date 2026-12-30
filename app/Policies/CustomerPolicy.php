<?php

namespace App\Policies;

use App\Enums\Permission;
use App\Models\Customer;
use App\Models\User;
use App\Support\TenantContext;

class CustomerPolicy
{
    public function __construct(private readonly TenantContext $tenant) {}

    public function viewAny(User $user): bool
    {
        $business = $this->tenant->business();

        return $business !== null
            && ($user->activeMembershipFor($business)?->hasPermission(Permission::CustomersView) ?? false);
    }

    public function create(User $user): bool
    {
        $business = $this->tenant->business();

        return $business !== null
            && ($user->activeMembershipFor($business)?->hasPermission(Permission::CustomersManage) ?? false);
    }

    public function update(User $user, Customer $customer): bool
    {
        return $user->activeMembershipFor($customer->business_id)?->hasPermission(Permission::CustomersManage) ?? false;
    }

    public function delete(User $user, Customer $customer): bool
    {
        return $user->activeMembershipFor($customer->business_id)?->hasPermission(Permission::CustomersManage) ?? false;
    }
}
