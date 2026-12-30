<?php

use App\Enums\BusinessRole;
use App\Enums\ProductStatus;
use App\Enums\StockMovementType;
use App\Models\Business;
use App\Models\BusinessMembership;
use App\Models\Category;
use App\Models\InventoryStock;
use App\Models\Outlet;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\StockMovement;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

function makeCatalogWorkspace(BusinessRole $role = BusinessRole::Owner): array
{
    $user = User::factory()->create();
    $business = Business::factory()->create(['created_by' => $user->id]);
    BusinessMembership::factory()->create([
        'business_id' => $business->id,
        'user_id' => $user->id,
        'role' => $role,
    ]);
    $outlet = Outlet::factory()->primary()->create([
        'business_id' => $business->id,
        'code' => 'MAIN',
    ]);
    $user->forceFill(['current_business_id' => $business->id])->save();

    return compact('user', 'business', 'outlet');
}

test('owner can create, update, and delete categories while keeping products uncategorized', function () {
    ['user' => $owner, 'business' => $business] = makeCatalogWorkspace();

    $this->actingAs($owner)
        ->post(route('categories.store'), [
            'name' => 'Beverages',
            'description' => 'Drinks and coffee',
            'is_active' => true,
        ])
        ->assertRedirect(route('categories.index'));

    $category = Category::withoutGlobalScopes()
        ->where('business_id', $business->id)
        ->where('name', 'Beverages')
        ->firstOrFail();

    $product = Product::factory()->create([
        'business_id' => $business->id,
        'category_id' => $category->id,
    ]);

    // Duplicate category name in same business fails.
    $this->actingAs($owner)
        ->post(route('categories.store'), ['name' => 'Beverages'])
        ->assertSessionHasErrors('name');

    $this->actingAs($owner)
        ->patch(route('categories.update', $category), [
            'name' => 'Cold Beverages',
            'description' => 'Iced drinks',
            'is_active' => true,
        ])
        ->assertRedirect(route('categories.index'));
    expect($category->fresh()->name)->toBe('Cold Beverages');

    $this->actingAs($owner)
        ->delete(route('categories.destroy', $category))
        ->assertRedirect(route('categories.index'));

    expect($category->fresh()->trashed())->toBeTrue();
    expect($product->fresh()->category_id)->toBeNull();
});

test('owner can create a product with image and opening stock movement', function () {
    Storage::fake('public');
    ['user' => $owner, 'business' => $business, 'outlet' => $outlet] = makeCatalogWorkspace();
    $category = Category::factory()->create(['business_id' => $business->id]);

    $response = $this->actingAs($owner)->post(route('products.store'), [
        'category_id' => $category->id,
        'name' => 'Artisan Cold Brew',
        'sku' => 'acb-001',
        'barcode' => '8990001112223',
        'description' => 'Bottled coffee',
        'image' => UploadedFile::fake()->image('coldbrew.png', 300, 300),
        'cost_price' => 12000,
        'selling_price' => 25000,
        'unit' => 'bottle',
        'status' => ProductStatus::Active->value,
        'track_stock' => true,
        'min_stock' => 8,
        'has_variants' => false,
        'initial_stock' => 20,
        'initial_outlet_id' => $outlet->id,
    ]);

    $response->assertRedirect(route('products.index'));

    $product = Product::withoutGlobalScopes()
        ->where('business_id', $business->id)
        ->where('sku', 'ACB-001')
        ->firstOrFail();

    expect($product->name)->toBe('Artisan Cold Brew');
    expect($product->image_path)->not->toBeNull();
    Storage::disk('public')->assertExists($product->image_path);

    $stock = InventoryStock::withoutGlobalScopes()
        ->where('outlet_id', $outlet->id)
        ->where('product_id', $product->id)
        ->firstOrFail();
    expect($stock->quantity)->toBe(20);
    expect($stock->min_stock)->toBe(8);

    $movement = StockMovement::withoutGlobalScopes()
        ->where('outlet_id', $outlet->id)
        ->where('product_id', $product->id)
        ->firstOrFail();
    expect($movement->type)->toBe(StockMovementType::OpeningStock);
    expect($movement->quantity_change)->toBe(20);
    expect($movement->quantity_before)->toBe(0);
    expect($movement->quantity_after)->toBe(20);
});

test('owner can create and update a product with variants and unique sku rules', function () {
    ['user' => $owner, 'business' => $business] = makeCatalogWorkspace();

    $this->actingAs($owner)->post(route('products.store'), [
        'name' => 'House Blend Coffee',
        'sku' => 'hbc',
        'cost_price' => 45000,
        'selling_price' => 85000,
        'unit' => 'pack',
        'status' => ProductStatus::Active->value,
        'track_stock' => true,
        'min_stock' => 5,
        'has_variants' => true,
        'variants' => [
            [
                'name' => '250g',
                'sku' => 'hbc-250',
                'barcode' => '8991111111111',
                'cost_price' => 45000,
                'selling_price' => 85000,
                'min_stock' => 5,
                'is_active' => true,
            ],
            [
                'name' => '500g',
                'sku' => 'hbc-500',
                'barcode' => '8992222222222',
                'cost_price' => 85000,
                'selling_price' => 155000,
                'min_stock' => 4,
                'is_active' => true,
            ],
        ],
    ])->assertRedirect(route('products.index'));

    $product = Product::withoutGlobalScopes()
        ->where('business_id', $business->id)
        ->where('sku', 'HBC')
        ->with('variants')
        ->firstOrFail();
    expect($product->variants)->toHaveCount(2);

    $firstVariant = $product->variants->firstWhere('sku', 'HBC-250');

    // Update keeping only the first variant deactivates the removed second variant.
    $this->actingAs($owner)->patch(route('products.update', $product), [
        'name' => 'House Blend Coffee',
        'sku' => 'HBC',
        'cost_price' => 45000,
        'selling_price' => 85000,
        'unit' => 'pack',
        'status' => ProductStatus::Active->value,
        'track_stock' => true,
        'min_stock' => 5,
        'has_variants' => true,
        'variants' => [
            [
                'id' => $firstVariant->id,
                'name' => '250g Bag',
                'sku' => 'HBC-250',
                'barcode' => '8991111111111',
                'cost_price' => 48000,
                'selling_price' => 90000,
                'min_stock' => 6,
                'is_active' => true,
            ],
        ],
    ])->assertRedirect(route('products.index'));

    expect($firstVariant->fresh()->name)->toBe('250g Bag');
    expect(ProductVariant::withoutGlobalScopes()->where('sku', 'HBC-500')->firstOrFail()->is_active)->toBeFalse();

    // Parent SKU cannot match an existing variant SKU.
    $this->actingAs($owner)->post(route('products.store'), [
        'name' => 'Colliding Product',
        'sku' => 'HBC-250',
        'cost_price' => 1000,
        'selling_price' => 2000,
        'unit' => 'pcs',
        'status' => ProductStatus::Active->value,
    ])->assertSessionHasErrors('sku');
});

test('products can be archived, restored, searched, and filtered by category', function () {
    ['user' => $owner, 'business' => $business] = makeCatalogWorkspace();
    $catDrinks = Category::factory()->create(['business_id' => $business->id, 'name' => 'Drinks']);
    $catSnacks = Category::factory()->create(['business_id' => $business->id, 'name' => 'Snacks']);

    $tea = Product::factory()->create([
        'business_id' => $business->id,
        'category_id' => $catDrinks->id,
        'name' => 'Green Tea',
        'sku' => 'DRK-TEA',
        'barcode' => '8997777777777',
    ]);
    Product::factory()->create([
        'business_id' => $business->id,
        'category_id' => $catSnacks->id,
        'name' => 'Butter Cookies',
        'sku' => 'SNK-CKY',
    ]);

    $this->actingAs($owner)
        ->get(route('products.index', ['category_id' => $catDrinks->id, 'search' => '8997777777777']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('products/index')
            ->has('products.data', 1)
            ->where('products.data.0.sku', 'DRK-TEA'));

    $this->actingAs($owner)
        ->patch(route('products.archive', $tea))
        ->assertRedirect(route('products.index'));
    expect($tea->fresh()->status)->toBe(ProductStatus::Archived);
    expect($tea->fresh()->archived_at)->not->toBeNull();

    // Archived items are hidden from default listing and visible under archived tab.
    $this->actingAs($owner)
        ->get(route('products.index'))
        ->assertInertia(fn (Assert $page) => $page->has('products.data', 1));

    $this->actingAs($owner)
        ->get(route('products.index', ['status' => 'archived']))
        ->assertInertia(fn (Assert $page) => $page
            ->has('products.data', 1)
            ->where('products.data.0.id', $tea->id));

    $this->actingAs($owner)
        ->patch(route('products.restore', $tea))
        ->assertRedirect(route('products.index'));
    expect($tea->fresh()->status)->toBe(ProductStatus::Active);
});

test('products and categories enforce tenant isolation and role authorization', function () {
    ['user' => $ownerA, 'business' => $bizA] = makeCatalogWorkspace(BusinessRole::Owner);
    ['user' => $cashierA] = makeCatalogWorkspace(BusinessRole::Cashier);
    $cashierBiz = Business::findOrFail($cashierA->current_business_id);
    $otherCategory = Category::factory()->create(['business_id' => $cashierBiz->id]);
    $otherProduct = Product::factory()->create(['business_id' => $cashierBiz->id]);

    // Cross-tenant mutations return 404.
    $this->actingAs($ownerA)
        ->patch(route('products.archive', $otherProduct))
        ->assertNotFound();
    $this->actingAs($ownerA)
        ->delete(route('categories.destroy', $otherCategory))
        ->assertNotFound();

    // Same business SKU is allowed across different tenants.
    Product::factory()->create(['business_id' => $bizA->id, 'sku' => $otherProduct->sku]);

    // Cashier can view products but cannot create or archive.
    $this->actingAs($cashierA)->get(route('products.index'))->assertOk();
    $this->actingAs($cashierA)->get(route('products.create'))->assertForbidden();
    $this->actingAs($cashierA)->post(route('products.store'), [
        'name' => 'Forbidden Item',
        'sku' => 'FRB-1',
        'cost_price' => 1000,
        'selling_price' => 2000,
        'unit' => 'pcs',
        'status' => ProductStatus::Active->value,
    ])->assertForbidden();
    $this->actingAs($cashierA)->patch(route('products.archive', $otherProduct))->assertForbidden();
});
