<?php

namespace App\Http\Controllers;

use App\Actions\Business\CreateBusinessWithOutlet;
use App\Enums\BusinessType;
use App\Http\Requests\Business\DeleteBusinessRequest;
use App\Http\Requests\Business\SwitchBusinessRequest;
use App\Http\Requests\Business\UpdateBusinessRequest;
use App\Http\Requests\Onboarding\CompleteOnboardingRequest;
use App\Models\Business;
use App\Notifications\BusinessActivityNotification;
use App\Support\RegionalOptions;
use App\Support\TenantContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class BusinessController extends Controller
{
    public function create(Request $request): Response
    {
        return Inertia::render('onboarding/setup', [
            'mode' => 'create',
            'businessTypes' => BusinessType::options(),
            'countries' => RegionalOptions::countries(),
            'currencies' => RegionalOptions::currencies(),
            'timezones' => RegionalOptions::timezones(),
            'defaults' => [
                'name' => '',
                'business_type' => BusinessType::Retail->value,
                'legal_name' => '',
                'email' => $request->user()->email,
                'phone' => '',
                'address' => '',
                'city' => '',
                'state' => '',
                'postal_code' => '',
                'country' => 'ID',
                'currency' => 'IDR',
                'timezone' => 'Asia/Jakarta',
                'tax_number' => '',
                'outlet_name' => 'Main Store',
                'outlet_code' => 'MAIN',
                'outlet_phone' => '',
                'outlet_same_address' => true,
                'outlet_address' => '',
                'outlet_city' => '',
                'outlet_state' => '',
                'outlet_postal_code' => '',
            ],
        ]);
    }

    public function store(
        CompleteOnboardingRequest $request,
        CreateBusinessWithOutlet $createBusinessWithOutlet,
    ): RedirectResponse {
        $business = $createBusinessWithOutlet->handle(
            $request->user(),
            $request->validated(),
        );

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Created and switched to {$business->name}.",
        ]);

        return redirect()->route('dashboard');
    }

    public function switch(SwitchBusinessRequest $request): RedirectResponse
    {
        $user = $request->user();
        $businessId = $request->integer('business_id');

        /** @var Business $business */
        $business = $user->activeBusinesses()->findOrFail($businessId);

        Gate::authorize('switch', $business);

        $user->forceFill(['current_business_id' => $business->id])->save();
        $request->session()->regenerate();

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Switched to {$business->name}.",
        ]);

        if (! $business->hasCompletedOnboarding()) {
            return redirect()->route('onboarding.show');
        }

        return redirect()->route('dashboard');
    }

    public function edit(Request $request, TenantContext $tenant): Response
    {
        $business = $tenant->businessOrFail();
        Gate::authorize('view', $business);

        return Inertia::render('settings/business', [
            'business' => [
                'id' => $business->id,
                'name' => $business->name,
                'slug' => $business->slug,
                'business_type' => $business->business_type->value,
                'business_type_label' => $business->business_type->label(),
                'legal_name' => $business->legal_name ?? '',
                'email' => $business->email ?? '',
                'phone' => $business->phone ?? '',
                'address' => $business->address ?? '',
                'city' => $business->city ?? '',
                'state' => $business->state ?? '',
                'postal_code' => $business->postal_code ?? '',
                'country' => $business->country,
                'currency' => $business->currency,
                'timezone' => $business->timezone,
                'tax_number' => $business->tax_number ?? '',
                'tax_rate' => (string) $business->tax_rate,
            ],
            'businessTypes' => BusinessType::options(),
            'countries' => RegionalOptions::countries(),
            'currencies' => RegionalOptions::currencies(),
            'timezones' => RegionalOptions::timezones(),
            'canUpdate' => $request->user()?->can('update', $business) ?? false,
            'canDelete' => $request->user()?->can('delete', $business) ?? false,
        ]);
    }

    public function update(UpdateBusinessRequest $request, TenantContext $tenant): RedirectResponse
    {
        $business = $tenant->businessOrFail();
        $validated = $request->validated();

        $business->fill([
            ...$validated,
            'slug' => $validated['name'] !== $business->name
                ? Business::generateUniqueSlug((string) $validated['name'], $business->id)
                : $business->slug,
        ])->save();

        $request->user()->notify(new BusinessActivityNotification(
            businessId: $business->id,
            title: 'Business profile updated',
            message: "Settings for {$business->name} were saved.",
            category: 'business',
            actionUrl: route('business.edit', absolute: false),
        ));

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Business settings updated.',
        ]);

        return to_route('business.edit');
    }

    public function destroy(DeleteBusinessRequest $request, TenantContext $tenant): RedirectResponse
    {
        $business = $tenant->businessOrFail();
        $user = $request->user();

        $nextBusiness = DB::transaction(function () use ($business, $user): ?Business {
            $deletedName = $business->name;

            $business->forceFill(['is_active' => false])->save();
            $business->delete();

            $fallback = $user->activeMemberships()
                ->with('business')
                ->where('business_id', '!=', $business->id)
                ->orderBy('joined_at')
                ->orderBy('id')
                ->get()
                ->first(static fn ($membership): bool => $membership->business->is_active)
                ?->business;

            $user->forceFill(['current_business_id' => $fallback?->id])->save();

            $user->notify(new BusinessActivityNotification(
                businessId: $fallback?->id,
                title: 'Business deleted',
                message: "{$deletedName} has been archived and removed from your active workspaces.",
                category: 'business',
                actionUrl: $fallback !== null ? route('dashboard', absolute: false) : route('onboarding.show', absolute: false),
            ));

            return $fallback;
        });

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Deleted {$business->name}.",
        ]);

        if ($nextBusiness === null || ! $nextBusiness->hasCompletedOnboarding()) {
            return redirect()->route('onboarding.show');
        }

        return redirect()->route('dashboard');
    }
}
