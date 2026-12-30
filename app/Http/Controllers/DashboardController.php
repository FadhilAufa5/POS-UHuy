<?php

namespace App\Http\Controllers;

use App\Enums\BusinessRole;
use App\Enums\MembershipStatus;
use App\Enums\ProductStatus;
use App\Models\BusinessMembership;
use App\Models\InventoryStock;
use App\Models\Outlet;
use App\Models\Product;
use App\Models\Sale;
use App\Support\TenantContext;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(Request $request, TenantContext $tenant): Response
    {
        $business = $tenant->businessOrFail();
        $membership = $tenant->membership();
        $user = $request->user();

        $outletsCount = Outlet::query()->count();
        $activeOutletsCount = Outlet::query()->active()->count();
        $membersCount = BusinessMembership::query()->count();
        $activeMembersCount = BusinessMembership::query()->active()->count();
        $productsCount = Product::query()->where('status', ProductStatus::Active->value)->count();
        $lowStockCount = InventoryStock::query()->whereColumn('quantity', '<=', 'min_stock')->count();

        $todayTotals = Sale::query()
            ->whereDate('sold_at', today())
            ->selectRaw('COUNT(*) as tx_count, COALESCE(SUM(grand_total), 0) as revenue')
            ->first();

        $primaryOutlet = Outlet::query()
            ->where('is_primary', true)
            ->first();

        $recentSales = Sale::query()
            ->with('outlet:id,name')
            ->orderByDesc('sold_at')
            ->orderByDesc('id')
            ->limit(5)
            ->get()
            ->map(static fn (Sale $sale): array => [
                'id' => $sale->id,
                'invoiceNumber' => $sale->invoice_number,
                'customerName' => $sale->customer_name ?? 'Walk-in Customer',
                'outletName' => $sale->outlet->name,
                'grandTotal' => (float) $sale->grand_total,
                'paymentMethodLabel' => $sale->payment_method->label(),
                'soldAt' => $sale->sold_at?->toISOString(),
            ]);

        $recentOutlets = Outlet::query()
            ->orderByDesc('is_primary')
            ->orderBy('name')
            ->orderBy('id')
            ->limit(5)
            ->get()
            ->map(static fn (Outlet $outlet): array => [
                'id' => $outlet->id,
                'name' => $outlet->name,
                'code' => $outlet->code,
                'city' => $outlet->city,
                'isPrimary' => $outlet->is_primary,
                'isActive' => $outlet->is_active,
            ]);

        $recentMembers = BusinessMembership::query()
            ->with('user:id,name,email')
            ->orderByRaw("CASE WHEN role = 'owner' THEN 0 WHEN role = 'manager' THEN 1 WHEN role = 'cashier' THEN 2 ELSE 3 END")
            ->orderBy('id')
            ->limit(5)
            ->get()
            ->map(static fn (BusinessMembership $item): array => [
                'id' => $item->id,
                'name' => $item->user->name,
                'email' => $item->user->email,
                'role' => $item->role->value,
                'roleLabel' => $item->role->label(),
                'status' => $item->status->value,
                'statusLabel' => $item->status->label(),
            ]);

        $hasCompletedProfile = $business->email !== null
            && $business->phone !== null
            && $business->address !== null;

        $checklist = [
            [
                'id' => 'primary-outlet',
                'title' => 'Set up your primary outlet',
                'description' => $primaryOutlet !== null
                    ? "{$primaryOutlet->name} ({$primaryOutlet->code}) is active."
                    : 'Add your first store location.',
                'completed' => $primaryOutlet !== null,
                'href' => route('outlets.index', absolute: false),
            ],
            [
                'id' => 'add-products',
                'title' => 'Add products to catalog',
                'description' => $productsCount > 0
                    ? "{$productsCount} active product(s) ready to sell."
                    : 'Create your first SKU and set pricing.',
                'completed' => $productsCount > 0,
                'href' => route('products.index', absolute: false),
            ],
            [
                'id' => 'business-profile',
                'title' => 'Complete contact details & tax rate',
                'description' => 'Configure receipt details and default tax rate.',
                'completed' => $hasCompletedProfile,
                'href' => route('business.edit', absolute: false),
            ],
            [
                'id' => 'invite-team',
                'title' => 'Add your team members',
                'description' => 'Assign Manager, Cashier, or Staff roles.',
                'completed' => $activeMembersCount > 1,
                'href' => route('team.index', absolute: false),
            ],
            [
                'id' => 'security-check',
                'title' => 'Review account security',
                'description' => 'Configure two-factor authentication or passkeys.',
                'completed' => $user !== null && $user->two_factor_confirmed_at !== null,
                'href' => route('security.edit', absolute: false),
            ],
        ];

        $role = $membership !== null ? $membership->role : BusinessRole::Staff;

        return Inertia::render('dashboard', [
            'business' => [
                'id' => $business->id,
                'name' => $business->name,
                'businessType' => $business->business_type->value,
                'businessTypeLabel' => $business->business_type->label(),
                'city' => $business->city,
                'country' => $business->country,
                'currency' => $business->currency,
                'timezone' => $business->timezone,
                'onboardingCompletedAt' => $business->onboarding_completed_at?->toISOString(),
            ],
            'stats' => [
                'todayRevenue' => (float) ($todayTotals?->getAttribute('revenue') ?? 0),
                'todayTransactions' => (int) ($todayTotals?->getAttribute('tx_count') ?? 0),
                'activeProductsCount' => $productsCount,
                'lowStockCount' => $lowStockCount,
                'outletsCount' => $outletsCount,
                'activeOutletsCount' => $activeOutletsCount,
                'membersCount' => $membersCount,
                'activeMembersCount' => $activeMembersCount,
                'roleLabel' => $role->label(),
                'roleStatus' => $membership !== null ? $membership->status->value : MembershipStatus::Inactive->value,
                'grantedPermissionsCount' => count($role->permissions()),
            ],
            'recentSales' => $recentSales,
            'recentOutlets' => $recentOutlets,
            'recentMembers' => $recentMembers,
            'checklist' => $checklist,
        ]);
    }
}
