<?php

use App\Models\Business;
use App\Models\BusinessMembership;
use App\Models\Outlet;
use App\Models\User;

test('guests are redirected to the login page', function () {
    $response = $this->get(route('dashboard'));
    $response->assertRedirect(route('login'));
});

test('authenticated users without a business are redirected to onboarding', function () {
    $user = User::factory()->create();
    $this->actingAs($user);

    $response = $this->get(route('dashboard'));
    $response->assertRedirect(route('onboarding.show'));
});

test('authenticated users with an onboarded business can visit the dashboard', function () {
    $user = User::factory()->create();
    $business = Business::factory()->create(['created_by' => $user->id]);
    BusinessMembership::factory()->owner()->create([
        'business_id' => $business->id,
        'user_id' => $user->id,
    ]);
    Outlet::factory()->primary()->create(['business_id' => $business->id]);
    $user->forceFill(['current_business_id' => $business->id])->save();

    $response = $this->actingAs($user)->get(route('dashboard'));

    $response->assertOk();
});
