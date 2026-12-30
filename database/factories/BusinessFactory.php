<?php

namespace Database\Factories;

use App\Enums\BusinessType;
use App\Models\Business;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Business>
 */
class BusinessFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $name = fake()->company();

        return [
            'name' => $name,
            'slug' => Str::slug($name).'-'.fake()->unique()->numberBetween(100, 999999),
            'business_type' => fake()->randomElement(BusinessType::availableCases()),
            'legal_name' => $name.' LLC',
            'email' => fake()->companyEmail(),
            'phone' => fake()->phoneNumber(),
            'address' => fake()->streetAddress(),
            'city' => fake()->city(),
            'state' => fake()->randomElement(['DKI Jakarta', 'Jawa Barat', 'Jawa Tengah', 'Jawa Timur', 'Bali', 'Banten']),
            'postal_code' => fake()->postcode(),
            'country' => 'ID',
            'currency' => 'IDR',
            'timezone' => 'Asia/Jakarta',
            'tax_number' => null,
            'is_active' => true,
            'onboarding_completed_at' => now(),
            'created_by' => null,
        ];
    }

    public function retail(): static
    {
        return $this->state(fn (): array => [
            'business_type' => BusinessType::Retail,
        ]);
    }

    public function general(): static
    {
        return $this->state(fn (): array => [
            'business_type' => BusinessType::General,
        ]);
    }

    public function pendingOnboarding(): static
    {
        return $this->state(fn (): array => [
            'onboarding_completed_at' => null,
        ]);
    }

    public function inactive(): static
    {
        return $this->state(fn (): array => [
            'is_active' => false,
        ]);
    }
}
