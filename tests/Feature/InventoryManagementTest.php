<?php

use App\Enums\BusinessRole;
use App\Enums\StockMovementType;
use App\Enums\StockOpnameStatus;
use App\Models\Business;
use App\Models\BusinessMembership;
use App\Models\InventoryStock;
use App\Models\Outlet;
use App\Models\Product;
use App\Models\StockMovement;
use App\Models\StockOpname;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

function makeInventoryWorkspace(BusinessRole $role = BusinessRole::Owner): array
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
    $product = Product::factory()->create([
        'business_id' => $business->id,
        'name' => 'Sample Snack',
        'sku' => 'SNK-001',
        'min_stock' => 5,
    ]);
    $user->forceFill(['current_business_id' => $business->id])->save();

    return compact('user', 'business', 'outlet', 'product');
}

test('stock-in and adjustment update quantities and record immutable movements', function () {
    ['user' => $owner, 'outlet' => $outlet, 'product' => $product] = makeInventoryWorkspace();

    $this->actingAs($owner)
        ->post(route('inventory.stock-in'), [
            'outlet_id' => $outlet->id,
            'product_id' => $product->id,
            'quantity' => 15,
            'unit_cost' => 10000,
            'reference_code' => 'PO-101',
            'reason' => 'Supplier delivery',
        ])
        ->assertRedirect(route('inventory.index', ['outlet_id' => $outlet->id]));

    $stock = InventoryStock::withoutGlobalScopes()
        ->where('outlet_id', $outlet->id)
        ->where('product_id', $product->id)
        ->firstOrFail();
    expect($stock->quantity)->toBe(15);

    // Adjust down by 3.
    $this->actingAs($owner)
        ->post(route('inventory.adjust'), [
            'outlet_id' => $outlet->id,
            'product_id' => $product->id,
            'quantity_change' => -3,
            'reason' => 'Damaged package',
        ])
        ->assertRedirect(route('inventory.index', ['outlet_id' => $outlet->id]));
    expect($stock->fresh()->quantity)->toBe(12);

    // Reject adjustment below zero.
    $this->actingAs($owner)
        ->post(route('inventory.adjust'), [
            'outlet_id' => $outlet->id,
            'product_id' => $product->id,
            'quantity_change' => -50,
            'reason' => 'Impossible deduction',
        ])
        ->assertSessionHasErrors('quantity_change');
    expect($stock->fresh()->quantity)->toBe(12);

    // Reject zero adjustment.
    $this->actingAs($owner)
        ->post(route('inventory.adjust'), [
            'outlet_id' => $outlet->id,
            'product_id' => $product->id,
            'quantity_change' => 0,
            'reason' => 'No-op',
        ])
        ->assertSessionHasErrors('quantity_change');

    $movements = StockMovement::withoutGlobalScopes()
        ->where('outlet_id', $outlet->id)
        ->where('product_id', $product->id)
        ->orderBy('id')
        ->get();

    expect($movements)->toHaveCount(2);
    expect($movements[0]->type)->toBe(StockMovementType::StockIn);
    expect($movements[0]->quantity_before)->toBe(0);
    expect($movements[0]->quantity_after)->toBe(15);
    expect($movements[1]->type)->toBe(StockMovementType::Adjustment);
    expect($movements[1]->quantity_before)->toBe(15);
    expect($movements[1]->quantity_after)->toBe(12);

    // Movements are strictly immutable.
    expect(fn () => $movements[0]->update(['quantity_change' => 99]))
        ->toThrow(LogicException::class);
    expect(fn () => $movements[0]->delete())
        ->toThrow(LogicException::class);
});

test('crossing minimum stock threshold sends a low-stock notification to owner', function () {
    ['user' => $owner, 'outlet' => $outlet, 'product' => $product] = makeInventoryWorkspace();

    $this->actingAs($owner)->post(route('inventory.stock-in'), [
        'outlet_id' => $outlet->id,
        'product_id' => $product->id,
        'quantity' => 10,
    ]);

    $this->actingAs($owner)->patch(route('inventory.min-stock'), [
        'outlet_id' => $outlet->id,
        'product_id' => $product->id,
        'min_stock' => 6,
    ])->assertRedirect(route('inventory.index', ['outlet_id' => $outlet->id]));

    $this->actingAs($owner)->post(route('inventory.adjust'), [
        'outlet_id' => $outlet->id,
        'product_id' => $product->id,
        'quantity_change' => -5,
        'reason' => 'Manual deduction',
    ]);

    expect($owner->notifications()->where('data->title', 'Peringatan stok menipis')->count())->toBe(1);

    $this->actingAs($owner)
        ->get(route('inventory.index', ['outlet_id' => $outlet->id, 'filter' => 'low_stock']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('summary.lowStockCount', 1)
            ->has('items', 1));
});

test('stock opname draft can be completed to reconcile variance with movement records', function () {
    ['user' => $owner, 'outlet' => $outlet, 'product' => $product] = makeInventoryWorkspace();

    $this->actingAs($owner)->post(route('inventory.stock-in'), [
        'outlet_id' => $outlet->id,
        'product_id' => $product->id,
        'quantity' => 20,
    ]);

    $this->actingAs($owner)->post(route('inventory.opnames.store'), [
        'outlet_id' => $outlet->id,
        'notes' => 'End of month count',
        'complete_now' => false,
        'items' => [
            [
                'product_id' => $product->id,
                'product_variant_id' => null,
                'counted_quantity' => 17,
            ],
        ],
    ])->assertRedirect();

    $opname = StockOpname::withoutGlobalScopes()->firstOrFail();
    expect($opname->status)->toBe(StockOpnameStatus::Draft);

    // Draft does not mutate stock yet.
    $stock = InventoryStock::withoutGlobalScopes()
        ->where('outlet_id', $outlet->id)
        ->where('product_id', $product->id)
        ->firstOrFail();
    expect($stock->quantity)->toBe(20);

    $this->actingAs($owner)
        ->post(route('inventory.opnames.complete', $opname))
        ->assertRedirect(route('inventory.opnames.show', $opname));

    expect($opname->fresh()->status)->toBe(StockOpnameStatus::Completed);
    expect($stock->fresh()->quantity)->toBe(17);

    $opnameMovement = StockMovement::withoutGlobalScopes()
        ->where('type', StockMovementType::Opname->value)
        ->where('reference_id', $opname->id)
        ->firstOrFail();
    expect($opnameMovement->quantity_before)->toBe(20);
    expect($opnameMovement->quantity_change)->toBe(-3);
    expect($opnameMovement->quantity_after)->toBe(17);

    // Completing again fails validation.
    $this->actingAs($owner)
        ->post(route('inventory.opnames.complete', $opname))
        ->assertSessionHasErrors('opname');
});

test('staff and cashiers can view inventory but cannot mutate stock', function (BusinessRole $role) {
    ['user' => $user, 'outlet' => $outlet, 'product' => $product] = makeInventoryWorkspace($role);

    $this->actingAs($user)->get(route('inventory.index'))->assertOk();
    $this->actingAs($user)->get(route('inventory.movements'))->assertOk();
    $this->actingAs($user)->post(route('inventory.stock-in'), [
        'outlet_id' => $outlet->id,
        'product_id' => $product->id,
        'quantity' => 5,
    ])->assertForbidden();
    $this->actingAs($user)->post(route('inventory.adjust'), [
        'outlet_id' => $outlet->id,
        'product_id' => $product->id,
        'quantity_change' => -1,
        'reason' => 'Unauthorized',
    ])->assertForbidden();
    $this->actingAs($user)->get(route('inventory.opnames.create'))->assertForbidden();
})->with([
    BusinessRole::Cashier,
    BusinessRole::Staff,
]);
