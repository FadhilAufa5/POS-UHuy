<?php

namespace App\Http\Controllers;

use App\Enums\BusinessRole;
use App\Enums\Permission;
use App\Models\BusinessMembership;
use App\Support\TenantContext;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class RoleController extends Controller
{
    public function index(TenantContext $tenant): Response
    {
        Gate::authorize(Permission::RolesView->value);

        $memberCounts = BusinessMembership::query()
            ->selectRaw('role, COUNT(*) as aggregate')
            ->groupBy('role')
            ->pluck('aggregate', 'role');

        $roles = array_map(
            static fn (BusinessRole $role): array => [
                'value' => $role->value,
                'label' => $role->label(),
                'description' => $role->description(),
                'membersCount' => (int) ($memberCounts[$role->value] ?? 0),
                'permissionsCount' => count($role->permissions()),
            ],
            BusinessRole::cases(),
        );

        return Inertia::render('roles/index', [
            'roles' => $roles,
            'permissionGroups' => Permission::groupedMatrix(),
            'currentRole' => $tenant->role()?->value,
            'businessName' => $tenant->businessOrFail()->name,
        ]);
    }
}
