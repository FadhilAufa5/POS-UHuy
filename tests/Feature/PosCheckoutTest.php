<?php

use App\Enums\BusinessRole;
use App\Enums\DiscountType;
use App\Enums\PaymentMethod;
use App\Enums\StockMovementType;
use App\Models\Business;
use App\Models\BusinessMembership;
use App\Models\Customer;
use App\Models\InventoryStock;
use App\Models\Outlet;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Sale;
use App\Models\StockMovement;
use App\Models\User;
use App\Services\InventoryService;
use App\Support\TenantContext;
use Inertia\Testing\AssertableInertia as Assert;

function makePosWorkspace(BusinessRole $role = BusinessRole::Cashier): array
{
    $user = User::factory()->create();
    $business = Business::factory()->create([
        'created_by' => $user->id,
        'tax_rate' => '10.00',
    ]);
    BusinessMembership::factory()->create([
        'business_id' => $business->id,
        'user_id' => $user->id,
        'role' => $role,
    ]);
    $outlet = Outlet::factory()->primary()->create([
        'business_id' => $business->id,
        'code' => 'MAIN',
    ]);
    $product = Product::factory()->create([
        'business_id' => $business->id,
        'name' => 'Coffee Latte',
        'sku' => 'COF-LAT',
        'cost_price' => '10000.00',
        'selling_price' => '20000.00',
        'track_stock' => true,
        'min_stock' => 2,
    ]);
    $customer = Customer::factory()->create([
        'business_id' => $business->id,
        'name' => 'Jane Doe',
    ]);

    app(TenantContext::class)->runForBusiness($business, function () use ($outlet, $product, $user): void {
        app(InventoryService::class)->stockIn($outlet, $product, null, 10, $user);
    });

    $user->forceFill(['current_business_id' => $business->id])->save();

    return compact('user', 'business', 'outlet', 'product', 'customer');
}

test('cashier can complete a cash checkout with discount, tax, change, receipt, and stock deduction', function () {
    ['user' => $cashier, 'outlet' => $outlet, 'product' => $product, 'customer' => $customer] = makePosWorkspace();

    // 2 x 20,000 = 40,000 subtotal
    // 10% discount = 4,000 -> 36,000 taxable
    // 10% tax = 3,600 -> 39,600 grand total
    // cash_received = 50,000 -> change = 10,400
    $response = $this->actingAs($cashier)->post(route('pos.checkout'), [
        'outlet_id' => $outlet->id,
        'customer_id' => $customer->id,
        'items' => [
            ['product_id' => $product->id, 'quantity' => 2],
        ],
        'discount_type' => DiscountType::Percent->value,
        'discount_value' => 10,
        'apply_tax' => true,
        'payment_method' => PaymentMethod::Cash->value,
        'cash_received' => 50000,
    ]);

    $sale = Sale::withoutGlobalScopes()->firstOrFail();
    $response->assertRedirect(route('sales.show', ['sale' => $sale->id, 'completed' => 1]));

    expect((float) $sale->subtotal)->toBe(40000.0);
    expect((float) $sale->discount_amount)->toBe(4000.0);
    expect((float) $sale->tax_amount)->toBe(3600.0);
    expect((float) $sale->grand_total)->toBe(39600.0);
    expect((float) $sale->amount_paid)->toBe(50000.0);
    expect((float) $sale->change_amount)->toBe(10400.0);
    expect($sale->customer_name)->toBe('Jane Doe');

    $stock = InventoryStock::withoutGlobalScopes()
        ->where('outlet_id', $outlet->id)
        ->where('product_id', $product->id)
        ->firstOrFail();
    expect($stock->quantity)->toBe(8);

    $movement = StockMovement::withoutGlobalScopes()
        ->where('type', StockMovementType::Sale->value)
        ->where('reference_id', $sale->id)
        ->firstOrFail();
    expect($movement->quantity_change)->toBe(-2);
    expect($movement->quantity_before)->toBe(10);
    expect($movement->quantity_after)->toBe(8);

    // Receipt view renders cleanly.
    $this->actingAs($cashier)
        ->get(route('sales.receipt', $sale))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('sales/receipt')
            ->where('sale.invoice_number', $sale->invoice_number));
});

test('bank transfer records reference and deducts variant stock without requiring cash tendered', function () {
    ['user' => $cashier, 'business' => $business, 'outlet' => $outlet] = makePosWorkspace();

    $bag = Product::factory()->create([
        'business_id' => $business->id,
        'name' => 'Coffee Beans',
        'sku' => 'COF-BN',
        'has_variants' => true,
        'track_stock' => true,
    ]);
    $variant = ProductVariant::factory()->create([
        'business_id' => $business->id,
        'product_id' => $bag->id,
        'name' => '500g',
        'sku' => 'COF-BN-500',
        'selling_price' => '100000.00',
    ]);
    app(TenantContext::class)->runForBusiness($business, function () use ($outlet, $bag, $variant, $cashier): void {
        app(InventoryService::class)->stockIn($outlet, $bag, $variant, 5, $cashier);
    });

    $this->actingAs($cashier)->post(route('pos.checkout'), [
        'outlet_id' => $outlet->id,
        'items' => [
            ['product_id' => $bag->id, 'product_variant_id' => $variant->id, 'quantity' => 2],
        ],
        'discount_type' => DiscountType::Fixed->value,
        'discount_value' => 20000,
        'apply_tax' => false,
        'payment_method' => PaymentMethod::BankTransfer->value,
        'payment_reference' => 'BCA-998877',
    ])->assertRedirect();

    $sale = Sale::withoutGlobalScopes()->firstOrFail();
    expect($sale->payment_method)->toBe(PaymentMethod::BankTransfer);
    expect($sale->payment_reference)->toBe('BCA-998877');
    expect((float) $sale->grand_total)->toBe(180000.0);
    expect((float) $sale->change_amount)->toBe(0.0);

    $stock = InventoryStock::withoutGlobalScopes()
        ->where('outlet_id', $outlet->id)
        ->where('product_variant_id', $variant->id)
        ->firstOrFail();
    expect($stock->quantity)->toBe(3);
});

test('checkout rejects insufficient cash, insufficient stock, excessive discount, and empty cart', function () {
    ['user' => $cashier, 'outlet' => $outlet, 'product' => $product] = makePosWorkspace();

    $this->actingAs($cashier)->post(route('pos.checkout'), [
        'outlet_id' => $outlet->id,
        'items' => [],
        'discount_type' => DiscountType::None->value,
        'payment_method' => PaymentMethod::Cash->value,
        'cash_received' => 0,
    ])->assertSessionHasErrors('items');

    $this->actingAs($cashier)->post(route('pos.checkout'), [
        'outlet_id' => $outlet->id,
        'items' => [['product_id' => $product->id, 'quantity' => 1]],
        'discount_type' => DiscountType::None->value,
        'apply_tax' => true,
        'payment_method' => PaymentMethod::Cash->value,
        'cash_received' => 10000,
    ])->assertSessionHasErrors('cash_received');

    $this->actingAs($cashier)->post(route('pos.checkout'), [
        'outlet_id' => $outlet->id,
        'items' => [['product_id' => $product->id, 'quantity' => 1]],
        'discount_type' => DiscountType::Fixed->value,
        'discount_value' => 50000,
        'apply_tax' => false,
        'payment_method' => PaymentMethod::Cash->value,
        'cash_received' => 0,
    ])->assertSessionHasErrors('discount_value');

    $this->actingAs($cashier)->post(route('pos.checkout'), [
        'outlet_id' => $outlet->id,
        'items' => [['product_id' => $product->id, 'quantity' => 99]],
        'discount_type' => DiscountType::None->value,
        'apply_tax' => false,
        'payment_method' => PaymentMethod::Cash->value,
        'cash_received' => 5000000,
    ])->assertSessionHasErrors('items');

    expect(Sale::withoutGlobalScopes()->count())->toBe(0);
    expect(InventoryStock::withoutGlobalScopes()
        ->where('outlet_id', $outlet->id)
        ->where('product_id', $product->id)
        ->firstOrFail()
        ->quantity)->toBe(10);
});

test('staff cannot access POS or sales and cross-tenant sales return 404', function () {
    ['user' => $ownerA] = makePosWorkspace(BusinessRole::Owner);
    $saleA = Sale::create([
        'business_id' => $ownerA->current_business_id,
        'outlet_id' => Outlet::withoutGlobalScopes()->where('business_id', $ownerA->current_business_id)->value('id'),
        'cashier_id' => $ownerA->id,
        'invoice_number' => 'INV-CROSS-0001',
        'grand_total' => '20000.00',
        'subtotal' => '20000.00',
        'amount_paid' => '20000.00',
        'sold_at' => now(),
    ]);

    ['user' => $staffB] = makePosWorkspace(BusinessRole::Staff);
    ['user' => $cashierB] = makePosWorkspace(BusinessRole::Cashier);

    $this->actingAs($staffB)->get(route('pos.index'))->assertForbidden();
    $this->actingAs($staffB)->get(route('sales.index'))->assertForbidden();

    $this->actingAs($cashierB)->get(route('sales.show', $saleA))->assertNotFound();
    $this->actingAs($cashierB)->get(route('sales.receipt', $saleA))->assertNotFound();
});

test('cashier can manage customers scoped to the active business', function () {
    ['user' => $cashier, 'business' => $business] = makePosWorkspace(BusinessRole::Cashier);

    $this->actingAs($cashier)->post(route('customers.store'), [
        'name' => 'Walk-in VIP',
        'phone' => '+62 812 0000 1111',
        'email' => 'vip@example.test',
    ])->assertRedirect();

    $customer = Customer::withoutGlobalScopes()
        ->where('business_id', $business->id)
        ->where('name', 'Walk-in VIP')
        ->firstOrFail();

    $this->actingAs($cashier)->patch(route('customers.update', $customer), [
        'name' => 'Updated VIP',
        'phone' => '+62 812 0000 2222',
        'is_active' => true,
    ])->assertRedirect(route('customers.index'));
    expect($customer->fresh()->name)->toBe('Updated VIP');

    $this->actingAs($cashier)->delete(route('customers.destroy', $customer))
        ->assertRedirect(route('customers.index'));
    expect($customer->fresh()->trashed())->toBeTrue();
});
