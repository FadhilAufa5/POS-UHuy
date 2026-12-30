<?php

namespace App\Policies;

use App\Enums\Permission;
use App\Models\Business;
use App\Models\User;

class BusinessPolicy
{
    public function view(User $user, Business $business): bool
    {
        $membership = $user->activeMembershipFor($business);

        return $membership?->hasPermission(Permission::BusinessView) ?? false;
    }

    public function update(User $user, Business $business): bool
    {
        $membership = $user->activeMembershipFor($business);

        return $membership?->hasPermission(Permission::BusinessUpdate) ?? false;
    }

    public function delete(User $user, Business $business): bool
    {
        $membership = $user->activeMembershipFor($business);

        return $membership?->hasPermission(Permission::BusinessDelete) ?? false;
    }

    public function switch(User $user, Business $business): bool
    {
        return $business->is_active && $user->activeMembershipFor($business) !== null;
    }
}
