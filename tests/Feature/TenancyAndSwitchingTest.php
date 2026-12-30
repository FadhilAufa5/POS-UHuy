<?php

use App\Enums\BusinessRole;
use App\Models\Business;
use App\Models\BusinessMembership;
use App\Models\Outlet;
use App\Models\User;
use App\Support\TenantContext;
use Inertia\Testing\AssertableInertia as Assert;

function createBusinessWorkspace(User $owner, string $name, string $outletCode = 'MAIN'): array
{
    $business = Business::factory()->create([
        'name' => $name,
        'created_by' => $owner->id,
    ]);
    $membership = BusinessMembership::factory()->owner()->create([
        'business_id' => $business->id,
        'user_id' => $owner->id,
    ]);
    $outlet = Outlet::factory()->primary()->create([
        'business_id' => $business->id,
        'code' => $outletCode,
        'name' => "{$name} Main",
    ]);

    return compact('business', 'membership', 'outlet');
}

test('outlets and memberships are strictly isolated to the active business', function () {
    $ownerA = User::factory()->create();
    $wsA = createBusinessWorkspace($ownerA, 'Alpha Store', 'ALP');
    $ownerA->forceFill(['current_business_id' => $wsA['business']->id])->save();

    $ownerB = User::factory()->create();
    $wsB = createBusinessWorkspace($ownerB, 'Beta Store', 'BET');
    $ownerB->forceFill(['current_business_id' => $wsB['business']->id])->save();

    $this->actingAs($ownerA)
        ->get(route('outlets.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('outlets/index')
            ->has('outlets.data', 1)
            ->where('outlets.data.0.name', 'Alpha Store Main'));

    $this->actingAs($ownerA)
        ->get(route('team.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('team/index')
            ->has('members.data', 1)
            ->where('members.data.0.user_id', $ownerA->id));
});

test('cross-tenant outlet and membership mutations return 404 without modifying records', function () {
    $ownerA = User::factory()->create();
    $wsA = createBusinessWorkspace($ownerA, 'Alpha Store');
    $ownerA->forceFill(['current_business_id' => $wsA['business']->id])->save();

    $ownerB = User::factory()->create();
    $wsB = createBusinessWorkspace($ownerB, 'Beta Store');
    $otherOutlet = Outlet::factory()->create([
        'business_id' => $wsB['business']->id,
        'name' => 'Beta Secondary',
        'code' => 'BET-2',
    ]);
    $otherMembership = BusinessMembership::factory()->staff()->create([
        'business_id' => $wsB['business']->id,
    ]);

    $this->actingAs($ownerA)
        ->patch(route('outlets.update', $otherOutlet), [
            'name' => 'Tampered',
            'code' => 'HACK',
            'is_active' => true,
        ])
        ->assertNotFound();

    $this->actingAs($ownerA)
        ->patch(route('outlets.primary', $otherOutlet))
        ->assertNotFound();

    $this->actingAs($ownerA)
        ->delete(route('outlets.destroy', $otherOutlet))
        ->assertNotFound();

    $this->actingAs($ownerA)
        ->patch(route('team.update', $otherMembership), [
            'role' => BusinessRole::Owner->value,
            'status' => 'active',
        ])
        ->assertNotFound();

    $this->actingAs($ownerA)
        ->delete(route('team.destroy', $otherMembership))
        ->assertNotFound();

    expect($otherOutlet->fresh()->name)->toBe('Beta Secondary');
    expect($otherMembership->fresh()->role)->toBe(BusinessRole::Staff);
});

test('users can switch between businesses they belong to and cannot switch to unauthorized ones', function () {
    $user = User::factory()->create();
    $wsA = createBusinessWorkspace($user, 'First Business');
    $wsB = createBusinessWorkspace($user, 'Second Business');
    $user->forceFill(['current_business_id' => $wsA['business']->id])->save();

    $otherOwner = User::factory()->create();
    $wsC = createBusinessWorkspace($otherOwner, 'Foreign Business');

    $inactiveBusiness = Business::factory()->create(['created_by' => $user->id]);
    BusinessMembership::factory()->staff()->inactive()->create([
        'business_id' => $inactiveBusiness->id,
        'user_id' => $user->id,
    ]);

    $this->actingAs($user)
        ->post(route('businesses.switch'), ['business_id' => $wsB['business']->id])
        ->assertRedirect(route('dashboard'));
    expect($user->fresh()->current_business_id)->toBe($wsB['business']->id);

    $this->actingAs($user)
        ->post(route('businesses.switch'), ['business_id' => $wsC['business']->id])
        ->assertNotFound();
    expect($user->fresh()->current_business_id)->toBe($wsB['business']->id);

    $this->actingAs($user)
        ->post(route('businesses.switch'), ['business_id' => $inactiveBusiness->id])
        ->assertNotFound();
    expect($user->fresh()->current_business_id)->toBe($wsB['business']->id);
});

test('resolve tenant falls back when current business membership is revoked', function () {
    $user = User::factory()->create();
    $wsA = createBusinessWorkspace($user, 'Active Workspace');
    $wsB = createBusinessWorkspace($user, 'Revoked Workspace');

    $user->forceFill(['current_business_id' => $wsB['business']->id])->save();
    $wsB['membership']->delete();

    $this->actingAs($user)
        ->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('tenant.business.id', $wsA['business']->id));

    expect($user->fresh()->current_business_id)->toBe($wsA['business']->id);
});

test('belongs to business trait prevents cross-tenant creation when tenant isolation is enforced', function () {
    $businessA = Business::factory()->create();
    $businessB = Business::factory()->create();

    $tenant = app(TenantContext::class);
    $tenant->set($businessA, null, enforced: true);

    expect(fn () => Outlet::create([
        'business_id' => $businessB->id,
        'name' => 'Sneaky Branch',
        'code' => 'SNK-1',
    ]))->toThrow(LogicException::class);

    $tenant->clear(enforced: false);
});
