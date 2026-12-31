<?php

namespace Database\Seeders;

use App\Actions\Pos\CreateSaleAction;
use App\Enums\BusinessRole;
use App\Enums\BusinessType;
use App\Enums\DiscountType;
use App\Enums\MembershipStatus;
use App\Enums\PaymentMethod;
use App\Enums\ProductStatus;
use App\Enums\StockMovementType;
use App\Models\Business;
use App\Models\BusinessMembership;
use App\Models\Category;
use App\Models\Customer;
use App\Models\Outlet;
use App\Models\Plan;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Sale;
use App\Models\User;
use App\Notifications\BusinessActivityNotification;
use App\Services\InventoryService;
use App\Services\SubscriptionService;
use App\Support\TenantContext;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        Plan::firstOrCreate(
            ['code' => 'starter'],
            [
                'name' => 'Starter',
                'description' => 'Essential POS, catalog, and inventory management for growing stores.',
                'price_monthly' => '99000.00',
                'currency' => 'IDR',
                'max_outlets' => 3,
                'max_members' => 10,
                'max_products' => 200,
                'features' => ['pos', 'inventory', 'opname', 'audit_logs', 'multi_outlet'],
                'trial_days' => 14,
                'is_active' => true,
                'is_default' => true,
                'sort_order' => 1,
            ],
        );

        Plan::firstOrCreate(
            ['code' => 'growth'],
            [
                'name' => 'Growth',
                'description' => 'Higher limits for multi-branch retail and general commerce teams.',
                'price_monthly' => '249000.00',
                'currency' => 'IDR',
                'max_outlets' => 10,
                'max_members' => 50,
                'max_products' => 2000,
                'features' => ['pos', 'inventory', 'opname', 'audit_logs', 'multi_outlet', 'reports'],
                'trial_days' => 14,
                'is_active' => true,
                'is_default' => false,
                'sort_order' => 2,
            ],
        );

        Plan::firstOrCreate(
            ['code' => 'scale'],
            [
                'name' => 'Scale',
                'description' => 'Unlimited outlets, members, and SKUs ready for enterprise operations.',
                'price_monthly' => '599000.00',
                'currency' => 'IDR',
                'max_outlets' => null,
                'max_members' => null,
                'max_products' => null,
                'features' => ['*'],
                'trial_days' => 14,
                'is_active' => true,
                'is_default' => false,
                'sort_order' => 3,
            ],
        );

        $owner = User::firstOrCreate(
            ['email' => 'super@admin.com'],
            [
                'name' => 'UHuy Owner',
                'password' => 'password',
                'email_verified_at' => now(),
            ],
        );

        $manager = User::firstOrCreate(
            ['email' => 'manager@uhuypos.test'],
            [
                'name' => 'Sari Pratama',
                'password' => 'password',
                'email_verified_at' => now(),
            ],
        );

        $cashier = User::firstOrCreate(
            ['email' => 'cashier@uhuypos.test'],
            [
                'name' => 'Budi Santoso',
                'password' => 'password',
                'email_verified_at' => now(),
            ],
        );

        $staff = User::firstOrCreate(
            ['email' => 'staff@uhuypos.test'],
            [
                'name' => 'Rina Wijaya',
                'password' => 'password',
                'email_verified_at' => now(),
            ],
        );

        $retailBusiness = Business::firstOrCreate(
            ['slug' => 'uhuy-mart'],
            [
                'name' => 'UHuy Mart',
                'business_type' => BusinessType::Retail,
                'legal_name' => 'PT UHuy Ritel Nusantara',
                'email' => 'hello@uhuymart.test',
                'phone' => '+62 21 5550 1001',
                'address' => 'Jl. Jend. Sudirman No. 45',
                'city' => 'Jakarta',
                'state' => 'DKI Jakarta',
                'postal_code' => '12190',
                'country' => 'ID',
                'currency' => 'IDR',
                'timezone' => 'Asia/Jakarta',
                'tax_number' => '01.234.567.8-901.000',
                'tax_rate' => '11.00',
                'is_active' => true,
                'onboarding_completed_at' => now(),
                'created_by' => $owner->id,
            ],
        );

        if ((float) $retailBusiness->tax_rate === 0.0) {
            $retailBusiness->update(['tax_rate' => '11.00']);
        }

        $generalBusiness = Business::firstOrCreate(
            ['slug' => 'uhuy-everyday-goods'],
            [
                'name' => 'UHuy Everyday Goods',
                'business_type' => BusinessType::General,
                'legal_name' => 'CV UHuy Karya Mandiri',
                'email' => 'ops@uhuygoods.test',
                'phone' => '+62 22 4201 8899',
                'address' => 'Jl. Asia Afrika No. 18',
                'city' => 'Bandung',
                'state' => 'Jawa Barat',
                'postal_code' => '40111',
                'country' => 'ID',
                'currency' => 'IDR',
                'timezone' => 'Asia/Jakarta',
                'tax_rate' => '0.00',
                'is_active' => true,
                'onboarding_completed_at' => now(),
                'created_by' => $owner->id,
            ],
        );

        $memberships = [
            [$retailBusiness->id, $owner->id, BusinessRole::Owner],
            [$retailBusiness->id, $manager->id, BusinessRole::Manager],
            [$retailBusiness->id, $cashier->id, BusinessRole::Cashier],
            [$retailBusiness->id, $staff->id, BusinessRole::Staff],
            [$generalBusiness->id, $owner->id, BusinessRole::Owner],
        ];

        foreach ($memberships as [$businessId, $userId, $role]) {
            BusinessMembership::firstOrCreate(
                ['business_id' => $businessId, 'user_id' => $userId],
                [
                    'role' => $role,
                    'status' => MembershipStatus::Active,
                    'joined_at' => now(),
                ],
            );
        }

        $mainOutlet = Outlet::firstOrCreate(
            ['business_id' => $retailBusiness->id, 'code' => 'MAIN'],
            [
                'name' => 'Sudirman Flagship',
                'phone' => '+62 21 5550 1001',
                'address' => 'Jl. Jend. Sudirman No. 45',
                'city' => 'Jakarta',
                'state' => 'DKI Jakarta',
                'postal_code' => '12190',
                'is_primary' => true,
                'is_active' => true,
            ],
        );

        $kemangOutlet = Outlet::firstOrCreate(
            ['business_id' => $retailBusiness->id, 'code' => 'KMG'],
            [
                'name' => 'Kemang Corner',
                'phone' => '+62 21 5550 1002',
                'address' => 'Jl. Kemang Raya No. 12',
                'city' => 'Jakarta',
                'state' => 'DKI Jakarta',
                'postal_code' => '12730',
                'is_primary' => false,
                'is_active' => true,
            ],
        );

        Outlet::firstOrCreate(
            ['business_id' => $generalBusiness->id, 'code' => 'BDG-01'],
            [
                'name' => 'Bandung Central',
                'phone' => '+62 22 4201 8899',
                'address' => 'Jl. Asia Afrika No. 18',
                'city' => 'Bandung',
                'state' => 'Jawa Barat',
                'postal_code' => '40111',
                'is_primary' => true,
                'is_active' => true,
            ],
        );

        if ($owner->current_business_id === null) {
            $owner->forceFill(['current_business_id' => $retailBusiness->id])->save();
        }
        $manager->forceFill(['current_business_id' => $retailBusiness->id])->save();
        $cashier->forceFill(['current_business_id' => $retailBusiness->id])->save();
        $staff->forceFill(['current_business_id' => $retailBusiness->id])->save();

        if ($owner->notifications()->count() === 0) {
            $owner->notify(new BusinessActivityNotification(
                businessId: $retailBusiness->id,
                title: 'Welcome to UHuy POS',
                message: 'UHuy Mart is set up with 2 outlets, sample products, inventory, and 4 team members.',
                category: 'onboarding',
                actionUrl: route('dashboard', absolute: false),
            ));
        }

        $tenant = app(TenantContext::class);
        $inventory = app(InventoryService::class);
        $createSale = app(CreateSaleAction::class);
        $subscriptions = app(SubscriptionService::class);

        $subscriptions->provisionDefaultTrial($retailBusiness);
        $subscriptions->provisionDefaultTrial($generalBusiness);

        $subscriptions->provisionDefaultTrial($retailBusiness);
        $subscriptions->provisionDefaultTrial($generalBusiness);

        $tenant->runForBusiness($retailBusiness, function () use ($retailBusiness, $mainOutlet, $kemangOutlet, $owner, $cashier, $inventory, $createSale): void {
            if (Product::query()->exists()) {
                return;
            }

            $beverages = Category::create([
                'name' => 'Beverages',
                'slug' => 'beverages',
                'description' => 'Coffee, tea, bottled water, and ready-to-drink items.',
                'is_active' => true,
            ]);
            $snacks = Category::create([
                'name' => 'Snacks',
                'slug' => 'snacks',
                'description' => 'Crackers, nuts, chips, and sweet treats.',
                'is_active' => true,
            ]);
            $essentials = Category::create([
                'name' => 'Daily Essentials',
                'slug' => 'daily-essentials',
                'description' => 'Household items and personal care goods.',
                'is_active' => true,
            ]);

            $simpleProducts = [
                ['cat' => $beverages->id, 'name' => 'Mineral Water 600ml', 'sku' => 'BEV-WTR-600', 'barcode' => '8991234567001', 'cost' => '3000.00', 'price' => '6000.00', 'unit' => 'bottle', 'min' => 15, 'mainQty' => 48, 'kmgQty' => 24],
                ['cat' => $beverages->id, 'name' => 'Cold Brew Bottle 250ml', 'sku' => 'BEV-CLB-250', 'barcode' => '8991234567002', 'cost' => '14000.00', 'price' => '28000.00', 'unit' => 'bottle', 'min' => 10, 'mainQty' => 6, 'kmgQty' => 14],
                ['cat' => $beverages->id, 'name' => 'Matcha Oat Latte', 'sku' => 'BEV-MTC-250', 'barcode' => '8991234567003', 'cost' => '16000.00', 'price' => '32000.00', 'unit' => 'cup', 'min' => 8, 'mainQty' => 20, 'kmgQty' => 10],
                ['cat' => $snacks->id, 'name' => 'Sea Salt Potato Chips', 'sku' => 'SNK-CHP-001', 'barcode' => '8991234567010', 'cost' => '9000.00', 'price' => '18000.00', 'unit' => 'pack', 'min' => 10, 'mainQty' => 30, 'kmgQty' => 18],
                ['cat' => $snacks->id, 'name' => 'Roasted Almonds 100g', 'sku' => 'SNK-ALM-100', 'barcode' => '8991234567011', 'cost' => '22000.00', 'price' => '38000.00', 'unit' => 'pack', 'min' => 6, 'mainQty' => 4, 'kmgQty' => 9],
                ['cat' => $snacks->id, 'name' => 'Dark Chocolate Bar 70%', 'sku' => 'SNK-CHO-070', 'barcode' => '8991234567012', 'cost' => '18000.00', 'price' => '34000.00', 'unit' => 'pcs', 'min' => 8, 'mainQty' => 16, 'kmgQty' => 12],
                ['cat' => $essentials->id, 'name' => 'Cotton Tote Bag', 'sku' => 'ESS-TOT-001', 'barcode' => '8991234567020', 'cost' => '25000.00', 'price' => '55000.00', 'unit' => 'pcs', 'min' => 5, 'mainQty' => 15, 'kmgQty' => 8],
                ['cat' => $essentials->id, 'name' => 'Hand Sanitizer 100ml', 'sku' => 'ESS-SAN-100', 'barcode' => '8991234567021', 'cost' => '10000.00', 'price' => '22000.00', 'unit' => 'bottle', 'min' => 10, 'mainQty' => 25, 'kmgQty' => 15],
            ];

            $seededProducts = [];
            foreach ($simpleProducts as $item) {
                $product = Product::create([
                    'category_id' => $item['cat'],
                    'name' => $item['name'],
                    'sku' => $item['sku'],
                    'barcode' => $item['barcode'],
                    'cost_price' => $item['cost'],
                    'selling_price' => $item['price'],
                    'unit' => $item['unit'],
                    'status' => ProductStatus::Active,
                    'track_stock' => true,
                    'has_variants' => false,
                    'min_stock' => $item['min'],
                ]);

                $inventory->stockIn($mainOutlet, $product, null, $item['mainQty'], $owner, $item['cost'], 'Initial demo inventory', null, StockMovementType::OpeningStock);
                $inventory->stockIn($kemangOutlet, $product, null, $item['kmgQty'], $owner, $item['cost'], 'Initial demo inventory', null, StockMovementType::OpeningStock);

                $seededProducts[] = $product;
            }

            $coffee = Product::create([
                'category_id' => $beverages->id,
                'name' => 'House Blend Coffee Beans',
                'sku' => 'BEV-HBC',
                'barcode' => '8991234567090',
                'description' => 'Medium roast Arabica blend roasted weekly.',
                'cost_price' => '45000.00',
                'selling_price' => '85000.00',
                'unit' => 'pack',
                'status' => ProductStatus::Active,
                'track_stock' => true,
                'has_variants' => true,
                'min_stock' => 5,
            ]);

            $small = ProductVariant::create([
                'product_id' => $coffee->id,
                'name' => '250g Bag',
                'sku' => 'BEV-HBC-250',
                'barcode' => '8991234567091',
                'cost_price' => '45000.00',
                'selling_price' => '85000.00',
                'min_stock' => 5,
                'is_active' => true,
            ]);

            $large = ProductVariant::create([
                'product_id' => $coffee->id,
                'name' => '500g Bag',
                'sku' => 'BEV-HBC-500',
                'barcode' => '8991234567092',
                'cost_price' => '85000.00',
                'selling_price' => '155000.00',
                'min_stock' => 5,
                'is_active' => true,
            ]);

            $inventory->stockIn($mainOutlet, $coffee, $small, 18, $owner, $small->cost_price, 'Initial demo inventory', null, StockMovementType::OpeningStock);
            $inventory->stockIn($mainOutlet, $coffee, $large, 10, $owner, $large->cost_price, 'Initial demo inventory', null, StockMovementType::OpeningStock);
            $inventory->stockIn($kemangOutlet, $coffee, $small, 12, $owner, $small->cost_price, 'Initial demo inventory', null, StockMovementType::OpeningStock);
            $inventory->stockIn($kemangOutlet, $coffee, $large, 6, $owner, $large->cost_price, 'Initial demo inventory', null, StockMovementType::OpeningStock);

            $customer = Customer::create([
                'name' => 'Andi Nugroho',
                'email' => 'andi@example.test',
                'phone' => '+62 812 8899 1122',
                'address' => 'Jl. Senopati No. 8, Jakarta',
                'is_active' => true,
            ]);

            Customer::create([
                'name' => 'Maya Kartika',
                'email' => 'maya@example.test',
                'phone' => '+62 813 4455 6677',
                'is_active' => true,
            ]);

            if (!Sale::query()->exists()) {
                $createSale->handle($retailBusiness, $cashier, [
                    'outlet_id' => $mainOutlet->id,
                    'customer_id' => $customer->id,
                    'items' => [
                        ['product_id' => $seededProducts[1]->id, 'quantity' => 2],
                        ['product_id' => $seededProducts[3]->id, 'quantity' => 1],
                        ['product_id' => $coffee->id, 'product_variant_id' => $small->id, 'quantity' => 1],
                    ],
                    'discount_type' => DiscountType::Percent->value,
                    'discount_value' => 5,
                    'apply_tax' => true,
                    'payment_method' => PaymentMethod::Cash->value,
                    'cash_received' => 200000,
                ]);
            }
        });
    }
}
