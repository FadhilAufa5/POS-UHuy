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
use App\Services\AuditLogger;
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
        CreateBusinessWithOutlet $createBusinessWithOutlet,
    ): RedirectResponse {
        $business = $createBusinessWithOutlet->handle(
            $request->user(),
            $request->validated(),
        );

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Berhasil membuat dan beralih ke {$business->name}.",
        ]);

        return redirect()->route('dashboard');
    }

    public function switch(SwitchBusinessRequest $request, AuditLogger $audit): RedirectResponse
    {
        $user = $request->user();
        $businessId = $request->integer('business_id');

        /** @var Business $business */
        $business = $user->activeBusinesses()->findOrFail($businessId);

        Gate::authorize('switch', $business);

        $user->forceFill(['current_business_id' => $business->id])->save();
        $request->session()->regenerate();

        $audit->log(
            action: 'business.switched',
            description: "Beralih ruang kerja aktif ke {$business->name}.",
            entity: $business,
            business: $business,
            actor: $user,
            request: $request,
        );

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Beralih ke {$business->name}.",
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

    public function update(UpdateBusinessRequest $request, TenantContext $tenant, AuditLogger $audit): RedirectResponse
    {
        $business = $tenant->businessOrFail();
        $validated = $request->validated();
        $oldValues = $business->only(['name', 'business_type', 'email', 'phone', 'country', 'currency', 'timezone', 'tax_rate']);
        $oldValues['business_type'] = $business->business_type->value;

        $business->fill([
            ...$validated,
            'slug' => $validated['name'] !== $business->name
                ? Business::generateUniqueSlug((string) $validated['name'], $business->id)
                : $business->slug,
        ])->save();

        $newValues = $business->only(['name', 'business_type', 'email', 'phone', 'country', 'currency', 'timezone', 'tax_rate']);
        $newValues['business_type'] = $business->business_type->value;

        $audit->log(
            action: 'business.updated',
            description: "Memperbarui pengaturan bisnis untuk {$business->name}.",
            entity: $business,
            oldValues: $oldValues,
            newValues: $newValues,
            business: $business,
            actor: $request->user(),
            request: $request,
        );

        $request->user()->notify(new BusinessActivityNotification(
            businessId: $business->id,
            title: 'Profil bisnis diperbarui',
            message: "Pengaturan untuk {$business->name} telah disimpan.",
            category: 'business',
            actionUrl: route('business.edit', absolute: false),
        ));

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Pengaturan bisnis berhasil diperbarui.',
        ]);

        return to_route('business.edit');
    }

    public function destroy(DeleteBusinessRequest $request, TenantContext $tenant, AuditLogger $audit): RedirectResponse
    {
        $business = $tenant->businessOrFail();
        $user = $request->user();

        $nextBusiness = DB::transaction(function () use ($business, $user, $audit, $request): ?Business {
            $deletedName = $business->name;

            $audit->log(
                action: 'business.deleted',
                description: "Mengarsipkan dan menghapus bisnis {$deletedName}.",
                entity: $business,
                oldValues: ['name' => $deletedName, 'slug' => $business->slug],
                business: $business,
                actor: $user,
                request: $request,
            );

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
                title: 'Bisnis dihapus',
                message: "{$deletedName} telah diarsipkan dan dihapus dari ruang kerja aktif Anda.",
                category: 'business',
                actionUrl: $fallback !== null ? route('dashboard', absolute: false) : route('onboarding.show', absolute: false),
            ));

            return $fallback;
        });

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Bisnis {$business->name} telah dihapus.",
        ]);

        if ($nextBusiness === null || ! $nextBusiness->hasCompletedOnboarding()) {
            return redirect()->route('onboarding.show');
        }

        return redirect()->route('dashboard');
    }
}
