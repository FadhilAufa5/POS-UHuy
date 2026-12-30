<?php

use App\Models\Business;
use App\Models\BusinessMembership;
use App\Models\Outlet;
use App\Models\User;

function makeOwnerWithPrimaryOutlet(): array
{
    $owner = User::factory()->create();
    $business = Business::factory()->create(['created_by' => $owner->id]);
    BusinessMembership::factory()->owner()->create([
        'business_id' => $business->id,
        'user_id' => $owner->id,
    ]);
    $primary = Outlet::factory()->primary()->create([
        'business_id' => $business->id,
        'code' => 'MAIN',
        'name' => 'Main Outlet',
    ]);
    $owner->forceFill(['current_business_id' => $business->id])->save();

    return compact('owner', 'business', 'primary');
}

test('owner can create, update, promote, and delete outlets with unique per-business codes', function () {
    ['owner' => $owner, 'business' => $business, 'primary' => $primary] = makeOwnerWithPrimaryOutlet();

    // Another business may reuse the same outlet code MAIN.
    $otherBusiness = Business::factory()->create();
    Outlet::factory()->primary()->create([
        'business_id' => $otherBusiness->id,
        'code' => 'BR-01',
    ]);

    $this->actingAs($owner)
        ->post(route('outlets.store'), [
            'name' => 'Kemang Branch',
            'code' => 'br-01',
            'city' => 'Jakarta',
        ])
        ->assertRedirect(route('outlets.index'));

    $branch = Outlet::withoutGlobalScopes()
        ->where('business_id', $business->id)
        ->where('code', 'BR-01')
        ->firstOrFail();

    expect($branch->name)->toBe('Kemang Branch');
    expect($branch->is_primary)->toBeFalse();

    // Duplicate code within same business fails.
    $this->actingAs($owner)
        ->post(route('outlets.store'), [
            'name' => 'Duplicate Code',
            'code' => 'BR-01',
        ])
        ->assertSessionHasErrors('code');

    // Update branch.
    $this->actingAs($owner)
        ->patch(route('outlets.update', $branch), [
            'name' => 'Kemang Flagship',
            'code' => 'BR-01',
            'city' => 'South Jakarta',
            'is_active' => true,
        ])
        ->assertRedirect(route('outlets.index'));
    expect($branch->fresh()->name)->toBe('Kemang Flagship');

    // Promote branch to primary.
    $this->actingAs($owner)
        ->patch(route('outlets.primary', $branch))
        ->assertRedirect(route('outlets.index'));
    expect($branch->fresh()->is_primary)->toBeTrue();
    expect($primary->fresh()->is_primary)->toBeFalse();

    // Now the old primary can be deleted.
    $this->actingAs($owner)
        ->delete(route('outlets.destroy', $primary))
        ->assertRedirect(route('outlets.index'));
    expect($primary->fresh()->trashed())->toBeTrue();
});

test('primary outlet cannot be deactivated or deleted and last outlet cannot be removed', function () {
    ['owner' => $owner, 'business' => $business, 'primary' => $primary] = makeOwnerWithPrimaryOutlet();

    $this->actingAs($owner)
        ->patch(route('outlets.update', $primary), [
            'name' => $primary->name,
            'code' => $primary->code,
            'is_active' => false,
        ])
        ->assertSessionHasErrors('is_active');

    $this->actingAs($owner)
        ->delete(route('outlets.destroy', $primary))
        ->assertSessionHasErrors('outlet');

    expect($primary->fresh()->is_active)->toBeTrue();
    expect($primary->fresh()->trashed())->toBeFalse();
});
