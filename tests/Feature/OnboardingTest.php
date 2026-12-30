<?php

use App\Enums\BusinessRole;
use App\Enums\BusinessType;
use App\Enums\MembershipStatus;
use App\Models\Business;
use App\Models\BusinessMembership;
use App\Models\Outlet;
use App\Models\User;

function validOnboardingPayload(array $overrides = []): array
{
    return array_merge([
        'name' => 'UHuy Corner Store',
        'business_type' => BusinessType::Retail->value,
        'legal_name' => 'PT UHuy Corner',
        'email' => 'hello@uhuycorner.test',
        'phone' => '+62 21 5550 2000',
        'address' => 'Jl. Braga No. 12',
        'city' => 'Bandung',
        'state' => 'Jawa Barat',
        'postal_code' => '40111',
        'country' => 'ID',
        'currency' => 'IDR',
        'timezone' => 'Asia/Jakarta',
        'tax_number' => '01.234.567.8-901.000',
        'outlet_name' => 'Braga Flagship',
        'outlet_code' => 'brg-01',
        'outlet_same_address' => true,
    ], $overrides);
}

test('onboarding screen renders for authenticated verified users without a business', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->get(route('onboarding.show'))
        ->assertOk();
});

test('completing onboarding creates business, owner membership, primary outlet, and notification', function () {
    $user = User::factory()->create();

    $response = $this->actingAs($user)
        ->post(route('onboarding.store'), validOnboardingPayload());

    $response->assertRedirect(route('dashboard'));

    $business = Business::where('name', 'UHuy Corner Store')->firstOrFail();
    expect($business->business_type)->toBe(BusinessType::Retail);
    expect($business->hasCompletedOnboarding())->toBeTrue();
    expect($business->created_by)->toBe($user->id);

    $membership = BusinessMembership::withoutGlobalScopes()
        ->where('business_id', $business->id)
        ->where('user_id', $user->id)
        ->firstOrFail();
    expect($membership->role)->toBe(BusinessRole::Owner);
    expect($membership->status)->toBe(MembershipStatus::Active);

    $outlet = Outlet::withoutGlobalScopes()
        ->where('business_id', $business->id)
        ->firstOrFail();
    expect($outlet->name)->toBe('Braga Flagship');
    expect($outlet->code)->toBe('BRG-01');
    expect($outlet->is_primary)->toBeTrue();
    expect($outlet->address)->toBe('Jl. Braga No. 12');

    expect($user->fresh()->current_business_id)->toBe($business->id);
    expect($user->notifications()->count())->toBe(1);
});

test('onboarding validates required fields and rejects unavailable business types', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->post(route('onboarding.store'), [])
        ->assertSessionHasErrors([
            'name',
            'business_type',
            'country',
            'currency',
            'timezone',
            'outlet_name',
            'outlet_code',
        ]);

    $this->actingAs($user)
        ->post(route('onboarding.store'), validOnboardingPayload([
            'business_type' => BusinessType::FoodAndBeverage->value,
        ]))
        ->assertSessionHasErrors('business_type');

    $this->actingAs($user)
        ->post(route('onboarding.store'), validOnboardingPayload([
            'business_type' => BusinessType::Service->value,
        ]))
        ->assertSessionHasErrors('business_type');
});

test('onboarding completes an existing draft business instead of creating a duplicate', function () {
    $user = User::factory()->create();
    $draft = Business::factory()->pendingOnboarding()->create([
        'name' => 'Draft Store',
        'created_by' => $user->id,
    ]);
    BusinessMembership::factory()->owner()->create([
        'business_id' => $draft->id,
        'user_id' => $user->id,
    ]);
    $user->forceFill(['current_business_id' => $draft->id])->save();

    $this->actingAs($user)
        ->post(route('onboarding.store'), validOnboardingPayload([
            'name' => 'Completed Store',
        ]))
        ->assertRedirect(route('dashboard'));

    expect(Business::count())->toBe(1);
    expect($draft->fresh()->name)->toBe('Completed Store');
    expect($draft->fresh()->hasCompletedOnboarding())->toBeTrue();
});

test('onboarded users are redirected from onboarding to dashboard and can create another business', function () {
    $user = User::factory()->create();
    $first = Business::factory()->create(['created_by' => $user->id]);
    BusinessMembership::factory()->owner()->create([
        'business_id' => $first->id,
        'user_id' => $user->id,
    ]);
    Outlet::factory()->primary()->create(['business_id' => $first->id]);
    $user->forceFill(['current_business_id' => $first->id])->save();

    $this->actingAs($user)
        ->get(route('onboarding.show'))
        ->assertRedirect(route('dashboard'));

    $this->actingAs($user)
        ->get(route('businesses.create'))
        ->assertOk();

    $this->actingAs($user)
        ->post(route('businesses.store'), validOnboardingPayload([
            'name' => 'Second UHuy Store',
            'outlet_code' => 'SEC-01',
        ]))
        ->assertRedirect(route('dashboard'));

    $second = Business::where('name', 'Second UHuy Store')->firstOrFail();
    expect($user->fresh()->current_business_id)->toBe($second->id);
});
