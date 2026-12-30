<?php

use App\Enums\BusinessRole;
use App\Enums\Permission;
use App\Models\Business;
use App\Models\BusinessMembership;
use App\Models\Outlet;
use App\Models\User;
use Illuminate\Support\Facades\Gate;

test('permission matrix matches role capabilities across all four roles', function (BusinessRole $role, Permission $permission, bool $expected) {
    expect($role->hasPermission($permission))->toBe($expected);
})->with([
    // Owner
    [BusinessRole::Owner, Permission::BusinessDelete, true],
    [BusinessRole::Owner, Permission::TeamManage, true],
    [BusinessRole::Owner, Permission::OutletsManage, true],
    [BusinessRole::Owner, Permission::ReportsView, true],
    // Manager
    [BusinessRole::Manager, Permission::BusinessView, true],
    [BusinessRole::Manager, Permission::BusinessUpdate, true],
    [BusinessRole::Manager, Permission::BusinessDelete, false],
    [BusinessRole::Manager, Permission::OutletsManage, true],
    [BusinessRole::Manager, Permission::TeamManage, true],
    [BusinessRole::Manager, Permission::RolesView, true],
    [BusinessRole::Manager, Permission::ReportsView, true],
    // Cashier
    [BusinessRole::Cashier, Permission::BusinessView, true],
    [BusinessRole::Cashier, Permission::BusinessUpdate, false],
    [BusinessRole::Cashier, Permission::OutletsView, true],
    [BusinessRole::Cashier, Permission::OutletsManage, false],
    [BusinessRole::Cashier, Permission::TeamView, false],
    [BusinessRole::Cashier, Permission::RolesView, false],
    [BusinessRole::Cashier, Permission::PosOperate, true],
    [BusinessRole::Cashier, Permission::CustomersManage, true],
    // Staff
    [BusinessRole::Staff, Permission::BusinessView, true],
    [BusinessRole::Staff, Permission::OutletsView, true],
    [BusinessRole::Staff, Permission::OutletsManage, false],
    [BusinessRole::Staff, Permission::TeamView, false],
    [BusinessRole::Staff, Permission::PosOperate, false],
    [BusinessRole::Staff, Permission::ProductsView, true],
    [BusinessRole::Staff, Permission::InventoryView, true],
]);

test('policies enforce business membership and prevent managers from managing owners', function () {
    $business = Business::factory()->create();
    $owner = User::factory()->create();
    $manager = User::factory()->create();
    $cashier = User::factory()->create();
    $outsider = User::factory()->create();

    $ownerMembership = BusinessMembership::factory()->owner()->create([
        'business_id' => $business->id,
        'user_id' => $owner->id,
    ]);
    $managerMembership = BusinessMembership::factory()->manager()->create([
        'business_id' => $business->id,
        'user_id' => $manager->id,
    ]);
    $cashierMembership = BusinessMembership::factory()->cashier()->create([
        'business_id' => $business->id,
        'user_id' => $cashier->id,
    ]);
    $outlet = Outlet::factory()->primary()->create(['business_id' => $business->id]);

    expect(Gate::forUser($owner)->allows('delete', $business))->toBeTrue();
    expect(Gate::forUser($manager)->allows('delete', $business))->toBeFalse();
    expect(Gate::forUser($manager)->allows('update', $business))->toBeTrue();
    expect(Gate::forUser($cashier)->allows('update', $business))->toBeFalse();
    expect(Gate::forUser($outsider)->allows('view', $business))->toBeFalse();

    expect(Gate::forUser($manager)->allows('update', $outlet))->toBeTrue();
    expect(Gate::forUser($cashier)->allows('update', $outlet))->toBeFalse();

    expect(Gate::forUser($manager)->allows('update', $ownerMembership))->toBeFalse();
    expect(Gate::forUser($manager)->allows('delete', $ownerMembership))->toBeFalse();
    expect(Gate::forUser($manager)->allows('update', $cashierMembership))->toBeTrue();
    expect(Gate::forUser($owner)->allows('update', $managerMembership))->toBeTrue();
});

test('unprivileged roles receive 403 on restricted endpoints', function (BusinessRole $role) {
    $user = User::factory()->create();
    $business = Business::factory()->create();
    BusinessMembership::factory()->create([
        'business_id' => $business->id,
        'user_id' => $user->id,
        'role' => $role,
    ]);
    $outlet = Outlet::factory()->primary()->create(['business_id' => $business->id]);
    $user->forceFill(['current_business_id' => $business->id])->save();

    $this->actingAs($user)
        ->patch(route('business.update'), [
            'name' => 'Unauthorized Rename',
            'business_type' => 'retail',
            'country' => 'ID',
            'currency' => 'IDR',
            'timezone' => 'Asia/Jakarta',
        ])
        ->assertForbidden();

    $this->actingAs($user)
        ->post(route('outlets.store'), [
            'name' => 'Sneaky Outlet',
            'code' => 'SNK-1',
        ])
        ->assertForbidden();

    $this->actingAs($user)
        ->delete(route('outlets.destroy', $outlet))
        ->assertForbidden();

    $this->actingAs($user)
        ->get(route('team.index'))
        ->assertForbidden();

    $this->actingAs($user)
        ->get(route('roles.index'))
        ->assertForbidden();
})->with([
    BusinessRole::Cashier,
    BusinessRole::Staff,
]);

test('manager cannot assign owner role or delete the business', function () {
    $owner = User::factory()->create();
    $manager = User::factory()->create();
    $business = Business::factory()->create(['created_by' => $owner->id]);

    $ownerMembership = BusinessMembership::factory()->owner()->create([
        'business_id' => $business->id,
        'user_id' => $owner->id,
    ]);
    BusinessMembership::factory()->manager()->create([
        'business_id' => $business->id,
        'user_id' => $manager->id,
    ]);
    $staffMembership = BusinessMembership::factory()->staff()->create([
        'business_id' => $business->id,
    ]);
    Outlet::factory()->primary()->create(['business_id' => $business->id]);
    $manager->forceFill(['current_business_id' => $business->id])->save();

    $this->actingAs($manager)
        ->patch(route('team.update', $ownerMembership), [
            'role' => BusinessRole::Staff->value,
            'status' => 'active',
        ])
        ->assertForbidden();

    $this->actingAs($manager)
        ->patch(route('team.update', $staffMembership), [
            'role' => BusinessRole::Owner->value,
            'status' => 'active',
        ])
        ->assertSessionHasErrors('role');

    $this->actingAs($manager)
        ->delete(route('business.destroy'), [
            'password' => 'password',
            'confirmation_name' => $business->name,
        ])
        ->assertForbidden();
});

test('owner can delete a business only with matching confirmation name and password', function () {
    $owner = User::factory()->create();
    $business = Business::factory()->create([
        'name' => 'Alpha, Inc.',
        'created_by' => $owner->id,
    ]);
    BusinessMembership::factory()->owner()->create([
        'business_id' => $business->id,
        'user_id' => $owner->id,
    ]);
    Outlet::factory()->primary()->create(['business_id' => $business->id]);
    $owner->forceFill(['current_business_id' => $business->id])->save();

    $this->actingAs($owner)
        ->delete(route('business.destroy'), [
            'password' => 'password',
            'confirmation_name' => 'Wrong Name',
        ])
        ->assertSessionHasErrors('confirmation_name');

    $this->actingAs($owner)
        ->delete(route('business.destroy'), [
            'password' => 'wrong-password',
            'confirmation_name' => 'Alpha, Inc.',
        ])
        ->assertSessionHasErrors('password');

    $this->actingAs($owner)
        ->delete(route('business.destroy'), [
            'password' => 'password',
            'confirmation_name' => 'Alpha, Inc.',
        ])
        ->assertRedirect(route('onboarding.show'));

    expect($business->fresh()->trashed())->toBeTrue();
    expect($owner->fresh()->current_business_id)->toBeNull();
});
