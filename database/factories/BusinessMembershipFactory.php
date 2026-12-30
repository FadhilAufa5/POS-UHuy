<?php

namespace Database\Factories;

use App\Enums\BusinessRole;
use App\Enums\MembershipStatus;
use App\Models\Business;
use App\Models\BusinessMembership;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<BusinessMembership>
 */
class BusinessMembershipFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'business_id' => Business::factory(),
            'user_id' => User::factory(),
            'role' => BusinessRole::Staff,
            'status' => MembershipStatus::Active,
            'joined_at' => now(),
        ];
    }

    public function owner(): static
    {
        return $this->state(fn (): array => [
            'role' => BusinessRole::Owner,
        ]);
    }

    public function manager(): static
    {
        return $this->state(fn (): array => [
            'role' => BusinessRole::Manager,
        ]);
    }

    public function cashier(): static
    {
        return $this->state(fn (): array => [
            'role' => BusinessRole::Cashier,
        ]);
    }

    public function staff(): static
    {
        return $this->state(fn (): array => [
            'role' => BusinessRole::Staff,
        ]);
    }

    public function inactive(): static
    {
        return $this->state(fn (): array => [
            'status' => MembershipStatus::Inactive,
        ]);
    }
}
