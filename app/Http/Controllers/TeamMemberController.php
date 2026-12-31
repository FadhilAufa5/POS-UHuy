<?php

namespace App\Http\Controllers;

use App\Enums\BusinessRole;
use App\Enums\MembershipStatus;
use App\Http\Requests\Team\StoreTeamMemberRequest;
use App\Http\Requests\Team\UpdateTeamMemberRequest;
use App\Models\BusinessMembership;
use App\Models\User;
use App\Notifications\BusinessActivityNotification;
use App\Services\AuditLogger;
use App\Services\SubscriptionService;
use App\Support\TenantContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class TeamMemberController extends Controller
{
    public function index(Request $request, TenantContext $tenant): Response
    {
        Gate::authorize('viewAny', BusinessMembership::class);

        $search = trim($request->string('search')->toString());
        $roleFilter = $request->string('role')->toString();
        $actorRole = $tenant->role() ?? BusinessRole::Staff;
        $user = $request->user();

        $members = BusinessMembership::query()
            ->with('user:id,name,email,email_verified_at')
            ->when($search !== '', function ($query) use ($search): void {
                $like = '%'.$search.'%';
                $query->whereHas('user', function ($userQuery) use ($like): void {
                    $userQuery->where('name', 'like', $like)
                        ->orWhere('email', 'like', $like);
                });
            })
            ->when(
                in_array($roleFilter, array_column(BusinessRole::cases(), 'value'), true),
                fn ($query) => $query->where('role', $roleFilter),
            )
            ->orderByRaw("CASE WHEN role = 'owner' THEN 0 WHEN role = 'manager' THEN 1 WHEN role = 'cashier' THEN 2 ELSE 3 END")
            ->orderBy('id')
            ->paginate(10)
            ->withQueryString()
            ->through(static fn (BusinessMembership $membership): array => [
                'id' => $membership->id,
                'user_id' => $membership->user_id,
                'name' => $membership->user->name,
                'email' => $membership->user->email,
                'email_verified' => $membership->user->email_verified_at !== null,
                'role' => $membership->role->value,
                'role_label' => $membership->role->label(),
                'status' => $membership->status->value,
                'status_label' => $membership->status->label(),
                'joined_at' => $membership->joined_at?->toISOString(),
                'is_self' => $user !== null && $membership->user_id === $user->id,
                'can_update' => $user?->can('update', $membership) ?? false,
                'can_delete' => $user?->can('delete', $membership) ?? false,
            ]);

        return Inertia::render('team/index', [
            'members' => $members,
            'filters' => [
                'search' => $search,
                'role' => in_array($roleFilter, array_column(BusinessRole::cases(), 'value'), true) ? $roleFilter : 'all',
            ],
            'summary' => [
                'total' => BusinessMembership::query()->count(),
                'active' => BusinessMembership::query()->active()->count(),
                'owners' => BusinessMembership::query()
                    ->where('role', BusinessRole::Owner->value)
                    ->where('status', MembershipStatus::Active->value)
                    ->count(),
            ],
            'assignableRoles' => BusinessRole::optionsFor($actorRole),
            'allRoles' => array_map(
                static fn (BusinessRole $role): array => [
                    'value' => $role->value,
                    'label' => $role->label(),
                ],
                BusinessRole::cases(),
            ),
            'canManage' => $user?->can('create', BusinessMembership::class) ?? false,
            'businessName' => $tenant->businessOrFail()->name,
        ]);
    }

    public function store(
        StoreTeamMemberRequest $request,
        TenantContext $tenant,
        SubscriptionService $subscriptions,
        AuditLogger $audit,
    ): RedirectResponse {
        $validated = $request->validated();
        $business = $tenant->businessOrFail();
        $subscriptions->assertWithinLimit($business, 'members', 'email');
        $email = (string) $validated['email'];
        $role = BusinessRole::from((string) $validated['role']);

        $result = DB::transaction(function () use ($business, $email, $role, $validated): array {
            $memberUser = User::where('email', $email)->first();
            $createdUser = false;

            if ($memberUser !== null) {
                $existingMembership = BusinessMembership::query()
                    ->where('user_id', $memberUser->id)
                    ->first();

                if ($existingMembership !== null) {
                    throw ValidationException::withMessages([
                        'email' => 'Pengguna ini sudah menjadi anggota bisnis ini.',
                    ]);
                }
            } else {
                $memberUser = User::create([
                    'name' => trim((string) $validated['name']),
                    'email' => $email,
                    'password' => (string) $validated['password'],
                ]);
                $createdUser = true;
            }

            BusinessMembership::create([
                'user_id' => $memberUser->id,
                'role' => $role,
                'status' => MembershipStatus::Active,
                'joined_at' => now(),
            ]);

            if ($memberUser->current_business_id === null) {
                $memberUser->forceFill(['current_business_id' => $business->id])->save();
            }

            $memberUser->notify(new BusinessActivityNotification(
                businessId: $business->id,
                title: "Ditambahkan ke {$business->name}",
                message: "Anda diberikan peran {$role->label()} di {$business->name}.",
                category: 'team',
                actionUrl: route('dashboard', absolute: false),
            ));

            return ['user' => $memberUser, 'created' => $createdUser];
        });

        /** @var User $addedUser */
        $addedUser = $result['user'];

        $audit->log(
            action: 'team.member_added',
            description: "Menambahkan {$addedUser->name} ({$addedUser->email}) sebagai {$role->label()}.",
            entity: $addedUser,
            newValues: ['email' => $addedUser->email, 'role' => $role->value],
            business: $business,
            actor: $request->user(),
            request: $request,
        );

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "{$addedUser->name} ditambahkan sebagai {$role->label()}.",
        ]);

        return to_route('team.index');
    }

    public function update(
        UpdateTeamMemberRequest $request,
        BusinessMembership $membership,
        TenantContext $tenant,
        AuditLogger $audit,
    ): RedirectResponse {
        $validated = $request->validated();
        $newRole = BusinessRole::from((string) $validated['role']);
        $newStatus = MembershipStatus::from((string) $validated['status']);
        $business = $tenant->businessOrFail();

        DB::transaction(function () use ($membership, $newRole, $newStatus, $business, $audit, $request): void {
            /** @var BusinessMembership $locked */
            $locked = BusinessMembership::query()->lockForUpdate()->findOrFail($membership->id);

            $isLosingOwnerPower = $locked->role === BusinessRole::Owner
                && $locked->status === MembershipStatus::Active
                && ($newRole !== BusinessRole::Owner || $newStatus !== MembershipStatus::Active);

            if ($isLosingOwnerPower) {
                $activeOwners = BusinessMembership::query()
                    ->lockForUpdate()
                    ->where('role', BusinessRole::Owner->value)
                    ->where('status', MembershipStatus::Active->value)
                    ->count();

                if ($activeOwners <= 1) {
                    throw ValidationException::withMessages([
                        'role' => 'Bisnis harus memiliki minimal satu pemilik aktif.',
                    ]);
                }
            }

            $previousRole = $locked->role;
            $previousStatus = $locked->status;

            $locked->update([
                'role' => $newRole,
                'status' => $newStatus,
            ]);

            $audit->log(
                action: 'team.member_updated',
                description: "Memperbarui {$locked->user->name}: peran {$previousRole->label()} → {$newRole->label()}, status {$previousStatus->label()} → {$newStatus->label()}.",
                entity: $locked,
                oldValues: ['role' => $previousRole->value, 'status' => $previousStatus->value],
                newValues: ['role' => $newRole->value, 'status' => $newStatus->value],
                business: $business,
                actor: $request->user(),
                request: $request,
            );

            if ($newStatus === MembershipStatus::Inactive) {
                $memberUser = $locked->user;
                if ($memberUser->current_business_id === $business->id) {
                    $memberUser->forceFill(['current_business_id' => null])->save();
                }
            } elseif ($previousRole !== $newRole) {
                $locked->user->notify(new BusinessActivityNotification(
                    businessId: $business->id,
                    title: 'Peran Anda diperbarui',
                    message: "Peran Anda di {$business->name} berubah dari {$previousRole->label()} menjadi {$newRole->label()}.",
                    category: 'team',
                    actionUrl: route('dashboard', absolute: false),
                ));
            }
        });

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Anggota tim berhasil diperbarui.',
        ]);

        return to_route('team.index');
    }

    public function destroy(BusinessMembership $membership, TenantContext $tenant, AuditLogger $audit, Request $request): RedirectResponse
    {
        Gate::authorize('delete', $membership);
        $business = $tenant->businessOrFail();

        DB::transaction(function () use ($membership, $business, $audit, $request): void {
            /** @var BusinessMembership $locked */
            $locked = BusinessMembership::query()->lockForUpdate()->findOrFail($membership->id);

            if ($locked->role === BusinessRole::Owner && $locked->status === MembershipStatus::Active) {
                $activeOwners = BusinessMembership::query()
                    ->lockForUpdate()
                    ->where('role', BusinessRole::Owner->value)
                    ->where('status', MembershipStatus::Active->value)
                    ->count();

                if ($activeOwners <= 1) {
                    throw ValidationException::withMessages([
                        'membership' => 'Bisnis harus memiliki minimal satu pemilik aktif.',
                    ]);
                }
            }

            $memberUser = $locked->user;
            $removedRole = $locked->role->value;
            $locked->delete();

            $audit->log(
                action: 'team.member_removed',
                description: "Mengeluarkan {$memberUser->name} ({$memberUser->email}) dari {$business->name}.",
                entity: $memberUser,
                oldValues: ['email' => $memberUser->email, 'role' => $removedRole],
                business: $business,
                actor: $request->user(),
                request: $request,
            );

            if ($memberUser->current_business_id === $business->id) {
                $memberUser->forceFill(['current_business_id' => null])->save();
            }
        });

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Anggota tim berhasil dikeluarkan.',
        ]);

        return to_route('team.index');
    }
}
