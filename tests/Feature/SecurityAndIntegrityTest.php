<?php

use App\Enums\BusinessRole;
use App\Enums\DiscountType;
use App\Enums\PaymentMethod;
use App\Enums\ProductStatus;
use App\Enums\SubscriptionStatus;
use App\Models\AuditLog;
use App\Models\Business;
use App\Models\BusinessMembership;
use App\Models\BusinessSubscription;
use App\Models\InventoryStock;
use App\Models\Outlet;
use App\Models\Plan;
use App\Models\Product;
use App\Models\Sale;
use App\Models\User;
use App\Services\AuditLogger;
use App\Services\InventoryService;
use App\Support\TenantContext;
use Illuminate\Http\UploadedFile;
use Illuminate\Validation\ValidationException;
use Inertia\Testing\AssertableInertia as Assert;

function makeSecurityWorkspace(BusinessRole $role = BusinessRole::Owner, string $taxRate = '11.00'): array
{
    $user = User::factory()->create();
    $business = Business::factory()->create([
        'created_by' => $user->id,
        'tax_rate' => $taxRate,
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
    $user->forceFill(['current_business_id' => $business->id])->save();

    return compact('user', 'business', 'outlet');
}

test('pos checkout ignores tampered client tax_rate and totals and uses business tax_rate', function () {
    ['user' => $owner, 'business' => $business, 'outlet' => $outlet] = makeSecurityWorkspace(BusinessRole::Cashier, '11.00');
    $product = Product::factory()->create([
        'business_id' => $business->id,
        'selling_price' => '100000.00',
        'track_stock' => true,
    ]);
    app(TenantContext::class)->runForBusiness($business, function () use ($outlet, $product, $owner): void {
        app(InventoryService::class)->stockIn($outlet, $product, null, 5, $owner);
    });

    $this->actingAs($owner)->post(route('pos.checkout'), [
        'outlet_id' => $outlet->id,
        'items' => [['product_id' => $product->id, 'quantity' => 1]],
        'discount_type' => DiscountType::None->value,
        'apply_tax' => true,
        'tax_rate' => 0,
        'grand_total' => 1,
        'subtotal' => 1,
        'payment_method' => PaymentMethod::Cash->value,
        'cash_received' => 120000,
    ])->assertRedirect();

    $sale = Sale::withoutGlobalScopes()->where('business_id', $business->id)->firstOrFail();
    expect((float) $sale->subtotal)->toBe(100000.0);
    expect((float) $sale->tax_rate)->toBe(11.0);
    expect((float) $sale->tax_amount)->toBe(11000.0);
    expect((float) $sale->grand_total)->toBe(111000.0);
    expect((float) $sale->change_amount)->toBe(9000.0);
});

test('spoofed business_id in payload cannot create records in another tenant', function () {
    ['user' => $ownerA, 'business' => $bizA] = makeSecurityWorkspace();
    ['business' => $bizB, 'outlet' => $outletB] = makeSecurityWorkspace();

    $this->actingAs($ownerA)->post(route('products.store'), [
        'business_id' => $bizB->id,
        'name' => 'Tenant A Item',
        'sku' => 'TEN-A-1',
        'cost_price' => 1000,
        'selling_price' => 2000,
        'unit' => 'pcs',
        'status' => ProductStatus::Active->value,
    ])->assertRedirect(route('products.index'));

    $created = Product::withoutGlobalScopes()->where('sku', 'TEN-A-1')->firstOrFail();
    expect($created->business_id)->toBe($bizA->id);

    // Cross-tenant outlet/product rejected cleanly by UpdateMinStockRequest.
    $productB = app(TenantContext::class)->runForBusiness(
        $bizB,
        static fn (): Product => Product::factory()->create(['business_id' => $bizB->id]),
    );
    $this->actingAs($ownerA)->patch(route('inventory.min-stock'), [
        'outlet_id' => $outletB->id,
        'product_id' => $productB->id,
        'min_stock' => 2,
    ])->assertSessionHasErrors(['outlet_id', 'product_id']);
});

test('audit logs record operations, redact sensitive keys, are immutable, and enforce RBAC', function () {
    ['user' => $ownerA, 'business' => $bizA, 'outlet' => $outletA] = makeSecurityWorkspace(BusinessRole::Owner);
    ['user' => $ownerB, 'business' => $bizB] = makeSecurityWorkspace(BusinessRole::Owner);
    ['user' => $cashier] = makeSecurityWorkspace(BusinessRole::Cashier);
    ['user' => $staff] = makeSecurityWorkspace(BusinessRole::Staff);

    $this->actingAs($ownerA)->post(route('products.store'), [
        'name' => 'Audited Tea',
        'sku' => 'AUD-TEA',
        'cost_price' => 5000,
        'selling_price' => 12000,
        'unit' => 'box',
        'status' => ProductStatus::Active->value,
        'initial_stock' => 4,
        'initial_outlet_id' => $outletA->id,
    ])->assertRedirect();

    $redactedLog = app(AuditLogger::class)->log(
        action: 'auth.test',
        description: 'Redaction check',
        newValues: ['name' => 'Alice', 'password' => 'super-secret', 'nested' => ['token' => 'abc123']],
        business: $bizA,
        actor: $ownerA,
    );
    expect($redactedLog->new_values)->toBe([
        'name' => 'Alice',
        'password' => '[redacted]',
        'nested' => ['token' => '[redacted]'],
    ]);

    // AuditLog immutability.
    expect(fn () => $redactedLog->update(['description' => 'Tampered']))
        ->toThrow(LogicException::class);
    expect(fn () => $redactedLog->delete())
        ->toThrow(LogicException::class);

    // Tenant isolation on audit logs page.
    $this->actingAs($ownerA)
        ->get(route('audit-logs.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('audit/index')
            ->has('logs.data', 2));

    $this->actingAs($ownerB)
        ->get(route('audit-logs.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('audit/index')
            ->has('logs.data', 0));

    // Cashier and Staff are forbidden from audit logs and billing.
    $this->actingAs($cashier)->get(route('audit-logs.index'))->assertForbidden();
    $this->actingAs($staff)->get(route('audit-logs.index'))->assertForbidden();
    $this->actingAs($cashier)->get(route('billing.show'))->assertForbidden();
    $this->actingAs($staff)->get(route('billing.show'))->assertForbidden();
});

test('subscription plan limits and inactive subscriptions block resource creation', function () {
    $plan = Plan::create([
        'code' => 'tiny',
        'name' => 'Tiny',
        'price_monthly' => '0.00',
        'currency' => 'IDR',
        'max_outlets' => 1,
        'max_members' => 1,
        'max_products' => 1,
        'features' => ['pos'],
        'trial_days' => 14,
        'is_active' => true,
        'is_default' => true,
        'sort_order' => 1,
    ]);

    ['user' => $owner, 'business' => $business] = makeSecurityWorkspace(BusinessRole::Owner);

    app(TenantContext::class)->runForBusiness($business, function () use ($business, $plan): void {
        BusinessSubscription::create([
            'business_id' => $business->id,
            'plan_id' => $plan->id,
            'status' => SubscriptionStatus::Active,
            'current_period_starts_at' => now(),
            'current_period_ends_at' => now()->addMonth(),
        ]);
    });

    // Already at 1/1 outlet and 1/1 member.
    $this->actingAs($owner)->post(route('outlets.store'), [
        'name' => 'Blocked Outlet',
        'code' => 'BLK-1',
    ])->assertSessionHasErrors('name');

    $this->actingAs($owner)->post(route('team.store'), [
        'name' => 'Blocked Member',
        'email' => 'blocked@example.test',
        'role' => BusinessRole::Staff->value,
        'password' => 'password123',
        'password_confirmation' => 'password123',
    ])->assertSessionHasErrors('email');

    // First product passes (0 -> 1), second fails (1/1).
    $this->actingAs($owner)->post(route('products.store'), [
        'name' => 'Allowed Product',
        'sku' => 'ALLOW-1',
        'cost_price' => 1000,
        'selling_price' => 2000,
        'unit' => 'pcs',
        'status' => ProductStatus::Active->value,
    ])->assertRedirect(route('products.index'));

    $this->actingAs($owner)->post(route('products.store'), [
        'name' => 'Blocked Product',
        'sku' => 'BLOCK-2',
        'cost_price' => 1000,
        'selling_price' => 2000,
        'unit' => 'pcs',
        'status' => ProductStatus::Active->value,
    ])->assertSessionHasErrors('name');

    $this->actingAs($owner)
        ->get(route('billing.show'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('settings/billing')
            ->where('usage.outlets', 1)
            ->where('usage.members', 1)
            ->where('usage.products', 1));
});

test('disallowed upload types are rejected and security headers are applied', function () {
    ['user' => $owner] = makeSecurityWorkspace(BusinessRole::Owner);

    $response = $this->actingAs($owner)->get(route('dashboard'));
    $response->assertHeader('X-Content-Type-Options', 'nosniff');
    $response->assertHeader('X-Frame-Options', 'SAMEORIGIN');
    $response->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

    $svgFile = UploadedFile::fake()->create('exploit.svg', 10, 'image/svg+xml');

    $this->actingAs($owner)->post(route('products.store'), [
        'name' => 'SVG Attempt',
        'sku' => 'SVG-1',
        'image' => $svgFile,
        'cost_price' => 1000,
        'selling_price' => 2000,
        'unit' => 'pcs',
        'status' => ProductStatus::Active->value,
    ])->assertSessionHasErrors('image');
});

test('lockOrCreateStock safely reuses existing row and rejects mismatched variants', function () {
    ['business' => $business, 'outlet' => $outlet] = makeSecurityWorkspace(BusinessRole::Owner);
    $productA = Product::factory()->create(['business_id' => $business->id]);
    $productB = Product::factory()->create(['business_id' => $business->id]);
    $variantB = $productB->variants()->create([
        'business_id' => $business->id,
        'name' => 'Other',
        'sku' => 'OTH-V1',
        'cost_price' => '1000.00',
        'selling_price' => '2000.00',
        'min_stock' => 1,
        'is_active' => true,
    ]);

    app(TenantContext::class)->runForBusiness($business, function () use ($outlet, $productA, $variantB): void {
        $service = app(InventoryService::class);
        $first = $service->lockOrCreateStock($outlet, $productA, null);
        $second = $service->lockOrCreateStock($outlet, $productA, null);

        expect($second->id)->toBe($first->id);
        expect(InventoryStock::query()->count())->toBe(1);
        expect(fn () => $service->lockOrCreateStock($outlet, $productA, $variantB))
            ->toThrow(ValidationException::class);
    });
});
