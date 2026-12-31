<?php

use App\Enums\BusinessRole;
use App\Enums\BusinessType;
use App\Enums\DiscountType;
use App\Enums\PaymentMethod;
use App\Enums\ProductStatus;
use App\Enums\StockMovementType;
use App\Models\Business;
use App\Models\Customer;
use App\Models\InventoryStock;
use App\Models\Outlet;
use App\Models\Product;
use App\Models\Sale;
use App\Models\StockMovement;
use App\Models\User;
use Illuminate\Support\Facades\URL;
use Inertia\Testing\AssertableInertia as Assert;

test('complete end-to-end mvp workflow satisfies all acceptance criteria', function () {
    // 1. User registers and verifies email.
    $this->post(route('register.store'), [
        'name' => 'Owner One',
        'email' => 'owner1@uhuypos.test',
        'password' => 'StrongPass123!',
        'password_confirmation' => 'StrongPass123!',
    ])->assertRedirect(route('verification.notice', absolute: false));

    $owner = User::where('email', 'owner1@uhuypos.test')->firstOrFail();

    $verificationUrl = URL::temporarySignedRoute(
        'verification.verify',
        now()->addMinutes(60),
        ['id' => $owner->id, 'hash' => sha1($owner->email)],
    );
    $this->actingAs($owner)->get($verificationUrl)
        ->assertRedirect(route('onboarding.show', absolute: false).'?verified=1');

    // 2. Owner creates a business + primary outlet via onboarding.
    $this->actingAs($owner)->post(route('onboarding.store'), [
        'name' => 'UHuy Kopi',
        'business_type' => BusinessType::Retail->value,
        'email' => 'hello@uhuykopi.test',
        'phone' => '+62 811 2233 4455',
        'address' => 'Jl. Dago No. 1',
        'city' => 'Bandung',
        'country' => 'ID',
        'currency' => 'IDR',
        'timezone' => 'Asia/Jakarta',
        'outlet_name' => 'Dago Main',
        'outlet_code' => 'DGO-1',
        'outlet_same_address' => true,
    ])->assertRedirect(route('dashboard'));

    $business = Business::where('name', 'UHuy Kopi')->firstOrFail();
    $outlet = Outlet::withoutGlobalScopes()->where('business_id', $business->id)->firstOrFail();

    // Configure 10% tax rate.
    $this->actingAs($owner)->patch(route('business.update'), [
        'name' => 'UHuy Kopi',
        'business_type' => BusinessType::Retail->value,
        'email' => 'hello@uhuykopi.test',
        'phone' => '+62 811 2233 4455',
        'address' => 'Jl. Dago No. 1',
        'city' => 'Bandung',
        'country' => 'ID',
        'currency' => 'IDR',
        'timezone' => 'Asia/Jakarta',
        'tax_rate' => 10,
    ])->assertRedirect(route('business.edit'));

    // 3. Owner creates a product with initial stock.
    $this->actingAs($owner)->post(route('products.store'), [
        'name' => 'Es Kopi Susu',
        'sku' => 'EKS-001',
        'cost_price' => 10000,
        'selling_price' => 25000,
        'unit' => 'cup',
        'status' => ProductStatus::Active->value,
        'track_stock' => true,
        'min_stock' => 5,
        'initial_stock' => 20,
        'initial_outlet_id' => $outlet->id,
    ])->assertRedirect(route('products.index'));

    $product = Product::withoutGlobalScopes()->where('business_id', $business->id)->firstOrFail();

    // Also create an archived product with 0 stock — must not inflate low-stock count on dashboard.
    $this->actingAs($owner)->post(route('products.store'), [
        'name' => 'Retired Drink',
        'sku' => 'RET-001',
        'cost_price' => 5000,
        'selling_price' => 15000,
        'unit' => 'cup',
        'status' => ProductStatus::Active->value,
        'track_stock' => true,
        'min_stock' => 10,
        'initial_stock' => 0,
        'initial_outlet_id' => $outlet->id,
    ])->assertRedirect(route('products.index'));
    $archivedProduct = Product::withoutGlobalScopes()->where('sku', 'RET-001')->firstOrFail();
    $this->actingAs($owner)->patch(route('products.archive', $archivedProduct))->assertRedirect();

    // 4. Inventory can be adjusted (-2 => 18 left).
    $this->actingAs($owner)->post(route('inventory.adjust'), [
        'outlet_id' => $outlet->id,
        'product_id' => $product->id,
        'quantity_change' => -2,
        'reason' => 'Spilled sample cups',
    ])->assertRedirect();

    // 5. Owner creates Cashier and Staff team members.
    $this->actingAs($owner)->post(route('team.store'), [
        'name' => 'Cashier One',
        'email' => 'cashier1@uhuypos.test',
        'role' => BusinessRole::Cashier->value,
        'password' => 'CashierPass123!',
        'password_confirmation' => 'CashierPass123!',
    ])->assertRedirect();

    $this->actingAs($owner)->post(route('team.store'), [
        'name' => 'Staff One',
        'email' => 'staff1@uhuypos.test',
        'role' => BusinessRole::Staff->value,
        'password' => 'StaffPass123!',
        'password_confirmation' => 'StaffPass123!',
    ])->assertRedirect();

    $cashier = User::where('email', 'cashier1@uhuypos.test')->firstOrFail();
    $staff = User::where('email', 'staff1@uhuypos.test')->firstOrFail();
    $cashier->forceFill(['email_verified_at' => now()])->save();
    $staff->forceFill(['email_verified_at' => now()])->save();

    // 6. Cashier adds a customer, accesses POS, and completes a sale.
    $this->actingAs($cashier)->post(route('customers.store'), [
        'name' => 'Budi Buyer',
        'phone' => '08123456789',
    ])->assertRedirect();
    $customer = Customer::withoutGlobalScopes()->where('business_id', $business->id)->firstOrFail();

    $this->actingAs($cashier)->get(route('pos.index'))->assertOk();

    // 3 x 25,000 = 75,000 subtotal + 10% tax (7,500) = 82,500 grand total; paid 100,000 => change 17,500.
    $this->actingAs($cashier)->post(route('pos.checkout'), [
        'outlet_id' => $outlet->id,
        'customer_id' => $customer->id,
        'items' => [['product_id' => $product->id, 'quantity' => 3]],
        'discount_type' => DiscountType::None->value,
        'apply_tax' => true,
        'payment_method' => PaymentMethod::Cash->value,
        'cash_received' => 100000,
    ])->assertRedirect();

    // 7. Payment record saved & stock decreased (18 - 3 = 15) & movement history recorded.
    $sale = Sale::withoutGlobalScopes()->where('business_id', $business->id)->firstOrFail();
    expect($sale->payment_method)->toBe(PaymentMethod::Cash);
    expect((float) $sale->grand_total)->toBe(82500.0);
    expect((float) $sale->amount_paid)->toBe(100000.0);
    expect((float) $sale->change_amount)->toBe(17500.0);

    $stock = InventoryStock::withoutGlobalScopes()
        ->where('outlet_id', $outlet->id)
        ->where('product_id', $product->id)
        ->firstOrFail();
    expect($stock->quantity)->toBe(15);

    $movements = StockMovement::withoutGlobalScopes()
        ->where('product_id', $product->id)
        ->orderBy('id')
        ->pluck('type')
        ->all();
    expect($movements)->toBe([
        StockMovementType::OpeningStock,
        StockMovementType::Adjustment,
        StockMovementType::Sale,
    ]);

    // 8. Transaction appears in history and receipt is viewable.
    $this->actingAs($cashier)->get(route('sales.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('sales.data', 1)
            ->where('sales.data.0.invoice_number', $sale->invoice_number));

    $this->actingAs($cashier)->get(route('sales.receipt', $sale))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('sales/receipt')
            ->where('sale.grand_total', 82500));

    // 9. Dashboard reflects actual sales data and excludes archived product from low-stock count.
    $this->actingAs($owner)->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('stats.todayRevenue', 82500)
            ->where('stats.todayTransactions', 1)
            ->where('stats.lowStockCount', 0)
            ->where('stats.activeProductsCount', 1)
            ->has('recentSales', 1)
            ->has('recentMembers', 3));

    // 10. Backend RBAC hides sales data from Staff and team list from Cashier on dashboard.
    $this->actingAs($staff)->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('stats.todayRevenue', null)
            ->where('stats.todayTransactions', null)
            ->where('stats.membersCount', null)
            ->has('recentSales', 0)
            ->has('recentMembers', 0));

    $this->actingAs($cashier)->get(route('dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('stats.todayRevenue', 82500)
            ->where('stats.membersCount', null)
            ->has('recentMembers', 0));

    // 11. Different business cannot access first business's data.
    $rival = User::factory()->create();
    $this->actingAs($rival)->post(route('onboarding.store'), [
        'name' => 'Rival Shop',
        'business_type' => BusinessType::General->value,
        'country' => 'ID',
        'currency' => 'IDR',
        'timezone' => 'Asia/Jakarta',
        'outlet_name' => 'Rival Main',
        'outlet_code' => 'RIV-1',
    ])->assertRedirect(route('dashboard'));

    $this->actingAs($rival)->get(route('sales.show', $sale))->assertNotFound();
    $this->actingAs($rival)->get(route('products.edit', $product))->assertNotFound();
    $this->actingAs($rival)->get(route('products.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->has('products.data', 0));
    $this->actingAs($rival)->get(route('customers.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->has('customers.data', 0));
    $this->actingAs($rival)->get(route('inventory.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->has('items', 0));
    $this->actingAs($rival)->get(route('sales.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->has('sales.data', 0));
});
