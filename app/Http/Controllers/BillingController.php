<?php

namespace App\Http\Controllers;

use App\Enums\Permission;
use App\Models\Plan;
use App\Services\SubscriptionService;
use App\Support\TenantContext;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class BillingController extends Controller
{
    public function show(TenantContext $tenant, SubscriptionService $subscriptions): Response
    {
        Gate::authorize(Permission::BillingView->value);

        $business = $tenant->businessOrFail();
        $subscription = $subscriptions->currentFor($business);
        $usage = $subscriptions->usageFor($business);

        $plans = Plan::query()
            ->active()
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get()
            ->map(static fn (Plan $plan): array => [
                'id' => $plan->id,
                'code' => $plan->code,
                'name' => $plan->name,
                'description' => $plan->description ?? '',
                'price_monthly' => (float) $plan->price_monthly,
                'currency' => $plan->currency,
                'max_outlets' => $plan->max_outlets,
                'max_members' => $plan->max_members,
                'max_products' => $plan->max_products,
                'features' => $plan->features ?? [],
                'is_current' => $subscription !== null && $subscription->plan_id === $plan->id,
            ])
            ->values()
            ->all();

        return Inertia::render('settings/billing', [
            'businessName' => $business->name,
            'subscription' => $subscription !== null ? [
                'plan_code' => $subscription->plan->code,
                'plan_name' => $subscription->plan->name,
                'price_monthly' => (float) $subscription->plan->price_monthly,
                'currency' => $subscription->plan->currency,
                'status' => $subscription->status->value,
                'status_label' => $subscription->status->label(),
                'grants_access' => $subscription->grantsAccess(),
                'trial_ends_at' => $subscription->trial_ends_at?->toISOString(),
                'current_period_ends_at' => $subscription->current_period_ends_at?->toISOString(),
                'limits' => [
                    'outlets' => $subscription->plan->max_outlets,
                    'members' => $subscription->plan->max_members,
                    'products' => $subscription->plan->max_products,
                ],
            ] : null,
            'usage' => $usage,
            'plans' => $plans,
        ]);
    }
}
