<?php

namespace App\Policies;

use App\Enums\Permission;
use App\Models\BusinessMembership;
use App\Models\User;
use App\Support\TenantContext;

class BusinessMembershipPolicy
{
    public function __construct(private readonly TenantContext $tenant) {}

    public function viewAny(User $user): bool
    {
        $business = $this->tenant->business();

        if ($business === null) {
            return false;
        }

        return $user->activeMembershipFor($business)?->hasPermission(Permission::TeamView) ?? false;
    }

    public function view(User $user, BusinessMembership $membership): bool
    {
        return $user->activeMembershipFor($membership->business_id)?->hasPermission(Permission::TeamView) ?? false;
    }

    public function create(User $user): bool
    {
        $business = $this->tenant->business();

        if ($business === null) {
            return false;
        }

        return $user->activeMembershipFor($business)?->hasPermission(Permission::TeamManage) ?? false;
    }

    public function update(User $user, BusinessMembership $membership): bool
    {
        $actor = $user->activeMembershipFor($membership->business_id);

        if ($actor === null || ! $actor->hasPermission(Permission::TeamManage)) {
            return false;
        }

        if ($membership->isOwner() && ! $actor->isOwner()) {
            return false;
        }

        return true;
    }

    public function delete(User $user, BusinessMembership $membership): bool
    {
        $actor = $user->activeMembershipFor($membership->business_id);

        if ($actor === null || ! $actor->hasPermission(Permission::TeamManage)) {
            return false;
        }

        if ($membership->isOwner() && ! $actor->isOwner()) {
            return false;
        }

        return true;
    }
}
