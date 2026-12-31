<?php

namespace App\Services;

use App\Enums\MembershipStatus;
use App\Enums\ProductStatus;
use App\Enums\SubscriptionStatus;
use App\Models\Business;
use App\Models\BusinessMembership;
use App\Models\BusinessSubscription;
use App\Models\Outlet;
use App\Models\Plan;
use App\Models\Product;
use App\Support\TenantContext;
use Illuminate\Validation\ValidationException;

class SubscriptionService
{
    public function __construct(private readonly TenantContext $tenant) {}

    public function provisionDefaultTrial(Business $business): ?BusinessSubscription
    {
        $defaultPlan = Plan::query()
            ->active()
            ->orderByDesc('is_default')
            ->orderBy('sort_order')
            ->first();

        if ($defaultPlan === null) {
            return null;
        }

        $trialDays = max(1, $defaultPlan->trial_days);

        return $this->tenant->runForBusiness(
            $business,
            static fn (): BusinessSubscription => BusinessSubscription::query()->firstOrCreate(
                ['business_id' => $business->id],
                [
                    'plan_id' => $defaultPlan->id,
                    'status' => SubscriptionStatus::Trialing,
                    'trial_ends_at' => now()->addDays($trialDays),
                    'current_period_starts_at' => now(),
                    'current_period_ends_at' => now()->addDays($trialDays),
                ],
            ),
        );
    }

    public function currentFor(Business $business): ?BusinessSubscription
    {
        return $this->tenant->runForBusiness(
            $business,
            static fn (): ?BusinessSubscription => BusinessSubscription::query()
                ->with('plan')
                ->where('business_id', $business->id)
                ->first(),
        );
    }

    /**
     * @return array{outlets: int, members: int, products: int}
     */
    public function usageFor(Business $business): array
    {
        return $this->tenant->runForBusiness(
            $business,
            static fn (): array => [
                'outlets' => Outlet::query()->count(),
                'members' => BusinessMembership::query()
                    ->where('status', MembershipStatus::Active->value)
                    ->count(),
                'products' => Product::query()
                    ->where('status', '!=', ProductStatus::Archived->value)
                    ->count(),
            ],
        );
    }

    public function hasFeature(Business $business, string $feature): bool
    {
        $subscription = $this->currentFor($business);
        if ($subscription === null) {
            return true;
        }

        return $subscription->grantsAccess() && $subscription->plan->hasFeature($feature);
    }

    public function withinLimit(Business $business, string $resource): bool
    {
        $subscription = $this->currentFor($business);
        if ($subscription === null) {
            return true;
        }

        if (! $subscription->grantsAccess()) {
            return false;
        }

        $limit = $subscription->plan->limitFor($resource);
        if ($limit === null) {
            return true;
        }

        $usage = $this->usageFor($business);

        return ($usage[$resource] ?? 0) < $limit;
    }

    public function assertWithinLimit(Business $business, string $resource, string $errorField = 'plan'): void
    {
        $subscription = $this->currentFor($business);
        if ($subscription === null) {
            return;
        }

        $resourceLabel = match ($resource) {
            'outlets' => 'outlet',
            'members' => 'anggota',
            'products' => 'produk',
            default => $resource,
        };

        if (! $subscription->grantsAccess()) {
            throw ValidationException::withMessages([
                $errorField => "Langganan {$subscription->plan->name} Anda berstatus {$subscription->status->label()}. Tingkatkan atau perpanjang paket untuk menambah {$resourceLabel}.",
            ]);
        }

        $limit = $subscription->plan->limitFor($resource);
        if ($limit === null) {
            return;
        }

        $usage = $this->usageFor($business);
        if (($usage[$resource] ?? 0) >= $limit) {
            throw ValidationException::withMessages([
                $errorField => "Paket {$subscription->plan->name} Anda hanya mendukung hingga {$limit} {$resourceLabel}. Tingkatkan paket untuk menambah kuota.",
            ]);
        }
    }

    /**
     * @return array{planName: string, planCode: string, status: string, statusLabel: string, grantsAccess: bool, trialEndsAt: string|null}|null
     */
    public function summaryFor(?Business $business): ?array
    {
        if ($business === null) {
            return null;
        }

        $subscription = $this->currentFor($business);
        if ($subscription === null) {
            return null;
        }

        return [
            'planName' => $subscription->plan->name,
            'planCode' => $subscription->plan->code,
            'status' => $subscription->status->value,
            'statusLabel' => $subscription->status->label(),
            'grantsAccess' => $subscription->grantsAccess(),
            'trialEndsAt' => $subscription->trial_ends_at?->toISOString(),
        ];
    }
}
