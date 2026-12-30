<?php

use App\Enums\BusinessRole;
use App\Enums\MembershipStatus;
use App\Models\Business;
use App\Models\BusinessMembership;
use App\Models\Outlet;
use App\Models\User;
use App\Notifications\BusinessActivityNotification;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;

function makeTeamWorkspace(): array
{
    $owner = User::factory()->create();
    $business = Business::factory()->create(['created_by' => $owner->id]);
    $ownerMembership = BusinessMembership::factory()->owner()->create([
        'business_id' => $business->id,
        'user_id' => $owner->id,
    ]);
    Outlet::factory()->primary()->create(['business_id' => $business->id]);
    $owner->forceFill(['current_business_id' => $business->id])->save();

    return compact('owner', 'business', 'ownerMembership');
}

test('owner can create a new team member account and assign role', function () {
    ['owner' => $owner, 'business' => $business] = makeTeamWorkspace();

    $this->actingAs($owner)
        ->post(route('team.store'), [
            'name' => 'New Cashier',
            'email' => 'Cashier@Example.com',
            'role' => BusinessRole::Cashier->value,
            'password' => 'secret-pass-1',
            'password_confirmation' => 'secret-pass-1',
        ])
        ->assertRedirect(route('team.index'));

    $cashier = User::where('email', 'cashier@example.com')->firstOrFail();
    expect($cashier->name)->toBe('New Cashier');
    expect($cashier->current_business_id)->toBe($business->id);

    $membership = BusinessMembership::withoutGlobalScopes()
        ->where('business_id', $business->id)
        ->where('user_id', $cashier->id)
        ->firstOrFail();
    expect($membership->role)->toBe(BusinessRole::Cashier);
    expect($cashier->notifications()->count())->toBe(1);
});

test('attaching an existing user does not overwrite their name or password', function () {
    ['owner' => $owner, 'business' => $business] = makeTeamWorkspace();

    $existing = User::factory()->create([
        'name' => 'Existing Person',
        'email' => 'existing@example.com',
        'password' => 'original-password',
    ]);

    $this->actingAs($owner)
        ->post(route('team.store'), [
            'name' => 'Attempted Override',
            'email' => 'existing@example.com',
            'role' => BusinessRole::Staff->value,
            'password' => 'hacked-password',
            'password_confirmation' => 'hacked-password',
        ])
        ->assertRedirect(route('team.index'));

    $existing->refresh();
    expect($existing->name)->toBe('Existing Person');
    expect(Hash::check('original-password', $existing->password))->toBeTrue();

    // Re-adding the same member returns validation error.
    $this->actingAs($owner)
        ->post(route('team.store'), [
            'email' => 'existing@example.com',
            'role' => BusinessRole::Manager->value,
        ])
        ->assertSessionHasErrors('email');
});

test('cannot demote, deactivate, or delete the last active owner', function () {
    ['owner' => $owner, 'ownerMembership' => $ownerMembership] = makeTeamWorkspace();

    $this->actingAs($owner)
        ->patch(route('team.update', $ownerMembership), [
            'role' => BusinessRole::Manager->value,
            'status' => MembershipStatus::Active->value,
        ])
        ->assertSessionHasErrors('role');

    $this->actingAs($owner)
        ->patch(route('team.update', $ownerMembership), [
            'role' => BusinessRole::Owner->value,
            'status' => MembershipStatus::Inactive->value,
        ])
        ->assertSessionHasErrors('role');

    $this->actingAs($owner)
        ->delete(route('team.destroy', $ownerMembership))
        ->assertSessionHasErrors('membership');

    expect($ownerMembership->fresh()->role)->toBe(BusinessRole::Owner);
    expect($ownerMembership->fresh()->status)->toBe(MembershipStatus::Active);
});

test('deactivating a member clears their active business context', function () {
    ['owner' => $owner, 'business' => $business] = makeTeamWorkspace();
    $staff = User::factory()->create(['current_business_id' => $business->id]);
    $staffMembership = BusinessMembership::factory()->staff()->create([
        'business_id' => $business->id,
        'user_id' => $staff->id,
    ]);

    $this->actingAs($owner)
        ->patch(route('team.update', $staffMembership), [
            'role' => BusinessRole::Staff->value,
            'status' => MembershipStatus::Inactive->value,
        ])
        ->assertRedirect(route('team.index'));

    expect($staff->fresh()->current_business_id)->toBeNull();
});

test('notifications are isolated per business and per user', function () {
    ['owner' => $owner, 'business' => $businessA] = makeTeamWorkspace();
    $businessB = Business::factory()->create(['created_by' => $owner->id]);
    BusinessMembership::factory()->owner()->create([
        'business_id' => $businessB->id,
        'user_id' => $owner->id,
    ]);
    $otherUser = User::factory()->create();

    $owner->notify(new BusinessActivityNotification(
        businessId: $businessA->id,
        title: 'Alpha Notice',
        message: 'Only for Alpha.',
    ));
    $owner->notify(new BusinessActivityNotification(
        businessId: $businessB->id,
        title: 'Beta Notice',
        message: 'Only for Beta.',
    ));

    $betaNotification = $owner->notifications()
        ->where('data->business_id', $businessB->id)
        ->firstOrFail();

    // While in Business A, only Alpha Notice appears.
    $this->actingAs($owner)
        ->get(route('notifications.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('notifications/index')
            ->has('items.data', 1)
            ->where('items.data.0.title', 'Alpha Notice'));

    // Cannot mark Business B's notification read while in Business A.
    $this->actingAs($owner)
        ->patch(route('notifications.mark-read', $betaNotification->id))
        ->assertNotFound();

    // Another user cannot mark owner's notification read.
    $this->actingAs($otherUser)
        ->patch(route('notifications.mark-read', $betaNotification->id))
        ->assertNotFound();

    // Mark all read in Business A leaves Business B unread.
    $this->actingAs($owner)
        ->post(route('notifications.mark-all-read'))
        ->assertRedirect();

    expect($betaNotification->fresh()->read_at)->toBeNull();
    expect($owner->notifications()->where('data->business_id', $businessA->id)->firstOrFail()->read_at)->not->toBeNull();
});
