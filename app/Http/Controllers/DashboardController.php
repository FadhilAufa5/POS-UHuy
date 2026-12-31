<?php

namespace App\Http\Controllers;

use App\Enums\BusinessRole;
use App\Enums\MembershipStatus;
use App\Enums\Permission;
use App\Enums\ProductStatus;
use App\Models\BusinessMembership;
use App\Models\InventoryStock;
use App\Models\Outlet;
use App\Models\Product;
use App\Models\Sale;
use App\Support\TenantContext;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(Request $request, TenantContext $tenant): Response
    {
        $business = $tenant->businessOrFail();
        $membership = $tenant->membership();
        $user = $request->user();

        $canViewSales = Gate::allows(Permission::SalesView->value);
        $canViewTeam = Gate::allows(Permission::TeamView->value);

        $outletsCount = Outlet::query()->count();
        $activeOutletsCount = Outlet::query()->active()->count();
        $activeMembersCount = $canViewTeam ? BusinessMembership::query()->active()->count() : 0;
        $membersCount = $canViewTeam ? BusinessMembership::query()->count() : 0;
        $productsCount = Product::query()->where('status', ProductStatus::Active->value)->count();

        $lowStockCount = InventoryStock::query()
            ->whereColumn('quantity', '<=', 'min_stock')
            ->whereHas('product', static function ($query): void {
                $query->where('status', '!=', ProductStatus::Archived->value)
                    ->where('track_stock', true);
            })
            ->count();

        $todayRevenue = null;
        $todayTransactions = null;
        $recentSales = [];

        if ($canViewSales) {
            $tz = $business->timezone !== '' ? $business->timezone : config('app.timezone', 'UTC');
            $nowLocal = CarbonImmutable::now($tz);
            $startUtc = $nowLocal->startOfDay()->utc();
            $endUtc = $nowLocal->endOfDay()->utc();

            $todayTotals = Sale::query()
                ->whereBetween('sold_at', [$startUtc, $endUtc])
                ->selectRaw('COUNT(*) as tx_count, COALESCE(SUM(grand_total), 0) as revenue')
                ->first();

            $todayRevenue = (float) ($todayTotals?->getAttribute('revenue') ?? 0);
            $todayTransactions = (int) ($todayTotals?->getAttribute('tx_count') ?? 0);

            $recentSales = Sale::query()
                ->with('outlet:id,name')
                ->orderByDesc('sold_at')
                ->orderByDesc('id')
                ->limit(5)
                ->get()
                ->map(static fn (Sale $sale): array => [
                    'id' => $sale->id,
                    'invoiceNumber' => $sale->invoice_number,
                    'customerName' => $sale->customer_name ?? 'Pelanggan Umum',
                    'outletName' => $sale->outlet->name,
                    'grandTotal' => (float) $sale->grand_total,
                    'paymentMethodLabel' => $sale->payment_method->label(),
                    'soldAt' => $sale->sold_at?->toISOString(),
                ])
                ->values()
                ->all();
        }

        $primaryOutlet = Outlet::query()
            ->where('is_primary', true)
            ->first();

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

        $recentMembers = $canViewTeam
            ? BusinessMembership::query()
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
                ])
                ->values()
                ->all()
            : [];

        $hasCompletedProfile = $business->email !== null
            && $business->phone !== null
            && $business->address !== null;

        $checklist = [
            [
                'id' => 'primary-outlet',
                'title' => 'Atur outlet utama Anda',
                'description' => $primaryOutlet !== null
                    ? "{$primaryOutlet->name} ({$primaryOutlet->code}) aktif."
                    : 'Tambahkan lokasi toko pertama Anda.',
                'completed' => $primaryOutlet !== null,
                'href' => route('outlets.index', absolute: false),
            ],
            [
                'id' => 'add-products',
                'title' => 'Tambahkan produk ke katalog',
                'description' => $productsCount > 0
                    ? "{$productsCount} produk aktif siap dijual."
                    : 'Buat SKU pertama dan atur harga jual.',
                'completed' => $productsCount > 0,
                'href' => route('products.index', absolute: false),
            ],
            [
                'id' => 'business-profile',
                'title' => 'Lengkapi detail kontak & tarif pajak',
                'description' => 'Atur informasi struk dan tarif pajak bawaan.',
                'completed' => $hasCompletedProfile,
                'href' => route('business.edit', absolute: false),
            ],
            ...(
                $canViewTeam
                    ? [[
                        'id' => 'invite-team',
                        'title' => 'Tambahkan anggota tim',
                        'description' => 'Tetapkan peran Manajer, Kasir, atau Staf.',
                        'completed' => $activeMembersCount > 1,
                        'href' => route('team.index', absolute: false),
                    ]]
                    : []
            ),
            [
                'id' => 'security-check',
                'title' => 'Tinjau keamanan akun',
                'description' => 'Atur autentikasi dua faktor atau passkey.',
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
                'todayRevenue' => $todayRevenue,
                'todayTransactions' => $todayTransactions,
                'activeProductsCount' => $productsCount,
                'lowStockCount' => $lowStockCount,
                'outletsCount' => $outletsCount,
                'activeOutletsCount' => $activeOutletsCount,
                'membersCount' => $canViewTeam ? $membersCount : null,
                'activeMembersCount' => $canViewTeam ? $activeMembersCount : null,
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
