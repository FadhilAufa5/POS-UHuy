<?php

namespace Database\Factories;

use App\Models\Business;
use App\Models\Product;
use App\Models\ProductVariant;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<ProductVariant>
 */
class ProductVariantFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'business_id' => Business::factory(),
            'product_id' => Product::factory(),
            'name' => fake()->randomElement(['Small', 'Medium', 'Large']),
            'sku' => 'VAR-'.Str::upper(Str::random(6)),
            'barcode' => fake()->ean13(),
            'cost_price' => '10000.00',
            'selling_price' => '18000.00',
            'min_stock' => 5,
            'is_active' => true,
        ];
    }
}
