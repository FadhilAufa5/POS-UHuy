<?php

namespace App\Http\Controllers;

use App\Actions\Business\CreateBusinessWithOutlet;
use App\Enums\BusinessType;
use App\Http\Requests\Onboarding\CompleteOnboardingRequest;
use App\Support\RegionalOptions;
use App\Support\TenantContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class OnboardingController extends Controller
{
    public function show(Request $request, TenantContext $tenant): Response|RedirectResponse
    {
        $existingBusiness = $tenant->business();

        if ($existingBusiness !== null && $existingBusiness->hasCompletedOnboarding()) {
            return redirect()->route('dashboard');
        }

        $user = $request->user();

        return Inertia::render('onboarding/setup', [
            'mode' => 'onboarding',
            'businessTypes' => BusinessType::options(),
            'countries' => RegionalOptions::countries(),
            'currencies' => RegionalOptions::currencies(),
            'timezones' => RegionalOptions::timezones(),
            'defaults' => [
                'name' => $existingBusiness !== null ? $existingBusiness->name : '',
                'business_type' => $existingBusiness !== null && $existingBusiness->business_type->isAvailable()
                    ? $existingBusiness->business_type->value
                    : BusinessType::Retail->value,
                'legal_name' => $existingBusiness !== null ? ($existingBusiness->legal_name ?? '') : '',
                'email' => $existingBusiness !== null && $existingBusiness->email !== null
                    ? $existingBusiness->email
                    : $user->email,
                'phone' => $existingBusiness !== null ? ($existingBusiness->phone ?? '') : '',
                'address' => $existingBusiness !== null ? ($existingBusiness->address ?? '') : '',
                'city' => $existingBusiness !== null ? ($existingBusiness->city ?? '') : '',
                'state' => $existingBusiness !== null ? ($existingBusiness->state ?? '') : '',
                'postal_code' => $existingBusiness !== null ? ($existingBusiness->postal_code ?? '') : '',
                'country' => $existingBusiness !== null ? $existingBusiness->country : 'ID',
                'currency' => $existingBusiness !== null ? $existingBusiness->currency : 'IDR',
                'timezone' => $existingBusiness !== null ? $existingBusiness->timezone : 'Asia/Jakarta',
                'tax_number' => $existingBusiness !== null ? ($existingBusiness->tax_number ?? '') : '',
                'outlet_name' => 'Toko Utama',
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
        TenantContext $tenant,
        CreateBusinessWithOutlet $createBusinessWithOutlet,
    ): RedirectResponse {
        $existingBusiness = $tenant->business();

        if ($existingBusiness !== null && $existingBusiness->hasCompletedOnboarding()) {
            return redirect()->route('dashboard');
        }

        $draft = $existingBusiness !== null && ! $existingBusiness->hasCompletedOnboarding()
            ? $existingBusiness
            : null;

        $business = $createBusinessWithOutlet->handle(
            $request->user(),
            $request->validated(),
            $draft,
        );

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "{$business->name} siap digunakan. Selamat datang di UHuy POS!",
        ]);

        return redirect()->route('dashboard');
    }
}
