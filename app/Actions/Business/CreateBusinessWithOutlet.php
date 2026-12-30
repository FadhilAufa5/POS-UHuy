<?php

namespace App\Actions\Business;

use App\Enums\BusinessRole;
use App\Enums\MembershipStatus;
use App\Models\Business;
use App\Models\BusinessMembership;
use App\Models\Outlet;
use App\Models\User;
use App\Notifications\BusinessActivityNotification;
use App\Support\TenantContext;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class CreateBusinessWithOutlet
{
    public function __construct(private readonly TenantContext $tenant) {}

    /**
     * Create or finalize a business workspace, assign the user as owner, and create its primary outlet.
     *
     * @param  array<string, mixed>  $data
     */
    public function handle(User $user, array $data, ?Business $existingDraft = null): Business
    {
        return DB::transaction(function () use ($user, $data, $existingDraft): Business {
            $name = trim((string) $data['name']);

            $businessAttributes = [
                'name' => $name,
                'slug' => Business::generateUniqueSlug($name, $existingDraft?->id),
                'business_type' => $data['business_type'],
                'legal_name' => $this->nullableTrim($data['legal_name'] ?? null),
                'email' => $this->nullableTrim($data['email'] ?? null),
                'phone' => $this->nullableTrim($data['phone'] ?? null),
                'address' => $this->nullableTrim($data['address'] ?? null),
                'city' => $this->nullableTrim($data['city'] ?? null),
                'state' => $this->nullableTrim($data['state'] ?? null),
                'postal_code' => $this->nullableTrim($data['postal_code'] ?? null),
                'country' => Str::upper((string) $data['country']),
                'currency' => Str::upper((string) $data['currency']),
                'timezone' => (string) $data['timezone'],
                'tax_number' => $this->nullableTrim($data['tax_number'] ?? null),
                'is_active' => true,
                'onboarding_completed_at' => now(),
            ];

            if ($existingDraft !== null) {
                $existingDraft->fill($businessAttributes)->save();
                $business = $existingDraft;
            } else {
                $business = Business::create([
                    ...$businessAttributes,
                    'created_by' => $user->id,
                ]);
            }

            $sameAddress = (bool) ($data['outlet_same_address'] ?? false);

            $this->tenant->runForBusiness($business, function () use ($user, $business, $data, $sameAddress): void {
                BusinessMembership::updateOrCreate(
                    [
                        'business_id' => $business->id,
                        'user_id' => $user->id,
                    ],
                    [
                        'role' => BusinessRole::Owner,
                        'status' => MembershipStatus::Active,
                        'joined_at' => now(),
                    ],
                );

                Outlet::create([
                    'business_id' => $business->id,
                    'name' => trim((string) $data['outlet_name']),
                    'code' => Str::upper(trim((string) $data['outlet_code'])),
                    'phone' => $this->nullableTrim($data['outlet_phone'] ?? ($sameAddress ? ($data['phone'] ?? null) : null)),
                    'address' => $sameAddress
                        ? $this->nullableTrim($data['address'] ?? null)
                        : $this->nullableTrim($data['outlet_address'] ?? null),
                    'city' => $sameAddress
                        ? $this->nullableTrim($data['city'] ?? null)
                        : $this->nullableTrim($data['outlet_city'] ?? null),
                    'state' => $sameAddress
                        ? $this->nullableTrim($data['state'] ?? null)
                        : $this->nullableTrim($data['outlet_state'] ?? null),
                    'postal_code' => $sameAddress
                        ? $this->nullableTrim($data['postal_code'] ?? null)
                        : $this->nullableTrim($data['outlet_postal_code'] ?? null),
                    'is_primary' => true,
                    'is_active' => true,
                ]);
            });

            $user->forceFill(['current_business_id' => $business->id])->save();

            $user->notify(new BusinessActivityNotification(
                businessId: $business->id,
                title: $existingDraft !== null ? 'Onboarding complete' : 'New business created',
                message: "{$business->name} is ready with its primary outlet. Invite your team or review roles next.",
                category: 'onboarding',
                actionUrl: route('dashboard', absolute: false),
            ));

            return $business;
        });
    }

    private function nullableTrim(mixed $value): ?string
    {
        if (! is_string($value)) {
            return null;
        }

        $trimmed = trim($value);

        return $trimmed === '' ? null : $trimmed;
    }
}
