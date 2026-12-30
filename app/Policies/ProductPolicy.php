<?php

namespace App\Policies;

use App\Enums\Permission;
use App\Models\Product;
use App\Models\User;
use App\Support\TenantContext;

class ProductPolicy
{
    public function __construct(private readonly TenantContext $tenant) {}

    public function viewAny(User $user): bool
    {
        $business = $this->tenant->business();

        return $business !== null
            && ($user->activeMembershipFor($business)?->hasPermission(Permission::ProductsView) ?? false);
    }

    public function view(User $user, Product $product): bool
    {
        return $user->activeMembershipFor($product->business_id)?->hasPermission(Permission::ProductsView) ?? false;
    }

    public function create(User $user): bool
    {
        $business = $this->tenant->business();

        return $business !== null
            && ($user->activeMembershipFor($business)?->hasPermission(Permission::ProductsManage) ?? false);
    }

    public function update(User $user, Product $product): bool
    {
        return $user->activeMembershipFor($product->business_id)?->hasPermission(Permission::ProductsManage) ?? false;
    }

    public function delete(User $user, Product $product): bool
    {
        return $user->activeMembershipFor($product->business_id)?->hasPermission(Permission::ProductsManage) ?? false;
    }
}
