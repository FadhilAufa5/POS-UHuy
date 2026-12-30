<?php

namespace App\Policies;

use App\Enums\Permission;
use App\Models\Category;
use App\Models\User;
use App\Support\TenantContext;

class CategoryPolicy
{
    public function __construct(private readonly TenantContext $tenant) {}

    public function viewAny(User $user): bool
    {
        $business = $this->tenant->business();

        return $business !== null
            && ($user->activeMembershipFor($business)?->hasPermission(Permission::ProductsView) ?? false);
    }

    public function create(User $user): bool
    {
        $business = $this->tenant->business();

        return $business !== null
            && ($user->activeMembershipFor($business)?->hasPermission(Permission::ProductsManage) ?? false);
    }

    public function update(User $user, Category $category): bool
    {
        return $user->activeMembershipFor($category->business_id)?->hasPermission(Permission::ProductsManage) ?? false;
    }

    public function delete(User $user, Category $category): bool
    {
        return $user->activeMembershipFor($category->business_id)?->hasPermission(Permission::ProductsManage) ?? false;
    }
}
