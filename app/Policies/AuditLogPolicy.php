<?php

namespace App\Policies;

use App\Enums\Permission;
use App\Models\User;
use App\Support\TenantContext;

class AuditLogPolicy
{
    public function __construct(private readonly TenantContext $tenant) {}

    public function viewAny(User $user): bool
    {
        $business = $this->tenant->business();

        return $business !== null
            && ($user->activeMembershipFor($business)?->hasPermission(Permission::AuditView) ?? false);
    }
}
