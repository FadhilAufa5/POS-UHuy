<?php

namespace Database\Factories;

use App\Enums\ProductStatus;
use App\Models\Business;
use App\Models\Product;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Product>
 */
class ProductFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $cost = fake()->numberBetween(5, 80) * 1000;
        $selling = $cost + fake()->numberBetween(5, 50) * 1000;

        return [
            'business_id' => Business::factory(),
            'category_id' => null,
            'name' => Str::title(rtrim(fake()->sentence(2), '.')),
            'sku' => 'SKU-'.Str::upper(Str::random(6)),
            'barcode' => fake()->ean13(),
            'description' => fake()->sentence(),
            'image_path' => null,
            'cost_price' => number_format($cost, 2, '.', ''),
            'selling_price' => number_format($selling, 2, '.', ''),
            'unit' => 'pcs',
            'status' => ProductStatus::Active,
            'track_stock' => true,
            'has_variants' => false,
            'min_stock' => 5,
            'archived_at' => null,
        ];
    }

    public function archived(): static
    {
        return $this->state(fn (): array => [
            'status' => ProductStatus::Archived,
            'archived_at' => now(),
        ]);
    }

    public function draft(): static
    {
        return $this->state(fn (): array => [
            'status' => ProductStatus::Draft,
        ]);
    }
}
