<?php

namespace App\Http\Middleware;

use App\Models\BusinessMembership;
use App\Services\SubscriptionService;
use App\Support\NotificationQuery;
use App\Support\TenantContext;
use Illuminate\Http\Request;
use Illuminate\Notifications\DatabaseNotification;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $user = $request->user();
        $tenant = app(TenantContext::class);
        $business = $tenant->business();
        $membership = $tenant->membership();

        $businesses = $tenant->memberships()->map(
            static fn (BusinessMembership $item): array => [
                'id' => $item->business->id,
                'name' => $item->business->name,
                'slug' => $item->business->slug,
                'businessType' => $item->business->business_type->value,
                'businessTypeLabel' => $item->business->business_type->label(),
                'role' => $item->role->value,
                'roleLabel' => $item->role->label(),
                'onboardingCompleted' => $item->business->hasCompletedOnboarding(),
            ],
        )->values()->all();

        $notifications = [
            'unreadCount' => 0,
            'items' => [],
        ];

        if ($user !== null) {
            $baseQuery = NotificationQuery::forUser($user, $business?->id);
            $unreadCount = (clone $baseQuery)->whereNull('read_at')->count();
            $items = (clone $baseQuery)
                ->latest()
                ->limit(5)
                ->get()
                ->map(static fn (DatabaseNotification $notification): array => NotificationQuery::serialize($notification))
                ->values()
                ->all();

            $notifications = [
                'unreadCount' => $unreadCount,
                'items' => $items,
            ];
        }

        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'auth' => [
                'user' => $user,
            ],
            'tenant' => [
                'business' => $business !== null ? [
                    'id' => $business->id,
                    'name' => $business->name,
                    'slug' => $business->slug,
                    'businessType' => $business->business_type->value,
                    'businessTypeLabel' => $business->business_type->label(),
                    'currency' => $business->currency,
                    'timezone' => $business->timezone,
                    'country' => $business->country,
                    'onboardingCompleted' => $business->hasCompletedOnboarding(),
                ] : null,
                'role' => $membership?->role->value,
                'roleLabel' => $membership?->role->label(),
                'permissions' => $membership !== null ? $membership->role->permissionValues() : [],
                'businesses' => $businesses,
                'subscription' => app(SubscriptionService::class)->summaryFor($business),
            ],
            'notifications' => $notifications,
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
        ];
    }
}
