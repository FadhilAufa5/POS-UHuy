<?php

namespace App\Models;

use App\Enums\MembershipStatus;
use App\Models\Scopes\BusinessScope;
use Database\Factories\UserFactory;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;
use Laravel\Fortify\Contracts\PasskeyUser;
use Laravel\Fortify\PasskeyAuthenticatable;
use Laravel\Fortify\TwoFactorAuthenticatable;

/**
 * @property int $id
 * @property string $name
 * @property string $email
 * @property Carbon|null $email_verified_at
 * @property int|null $current_business_id
 * @property string $password
 * @property string|null $two_factor_secret
 * @property string|null $two_factor_recovery_codes
 * @property Carbon|null $two_factor_confirmed_at
 * @property string|null $remember_token
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read Business|null $currentBusiness
 */
#[Fillable(['name', 'email', 'password'])]
#[Hidden(['password', 'two_factor_secret', 'two_factor_recovery_codes', 'remember_token'])]
class User extends Authenticatable implements MustVerifyEmail, PasskeyUser
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable, PasskeyAuthenticatable, TwoFactorAuthenticatable;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'two_factor_confirmed_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<Business, $this>
     */
    public function currentBusiness(): BelongsTo
    {
        return $this->belongsTo(Business::class, 'current_business_id');
    }

    /**
     * @return HasMany<BusinessMembership, $this>
     */
    public function memberships(): HasMany
    {
        return $this->hasMany(BusinessMembership::class)
            ->withoutGlobalScope(BusinessScope::class);
    }

    /**
     * @return HasMany<BusinessMembership, $this>
     */
    public function activeMemberships(): HasMany
    {
        return $this->memberships()
            ->where('status', MembershipStatus::Active->value)
            ->whereHas('business', fn ($query) => $query->where('is_active', true));
    }

    /**
     * @return BelongsToMany<Business, $this>
     */
    public function businesses(): BelongsToMany
    {
        return $this->belongsToMany(Business::class, 'business_memberships')
            ->withPivot(['id', 'role', 'status', 'joined_at'])
            ->withTimestamps();
    }

    /**
     * @return BelongsToMany<Business, $this>
     */
    public function activeBusinesses(): BelongsToMany
    {
        return $this->businesses()
            ->where('businesses.is_active', true)
            ->wherePivot('status', MembershipStatus::Active->value);
    }

    public function membershipFor(Business|int $business): ?BusinessMembership
    {
        $businessId = $business instanceof Business ? $business->id : $business;

        return $this->memberships()
            ->where('business_id', $businessId)
            ->first();
    }

    public function activeMembershipFor(Business|int $business): ?BusinessMembership
    {
        $businessId = $business instanceof Business ? $business->id : $business;

        return $this->activeMemberships()
            ->where('business_id', $businessId)
            ->first();
    }

    public function hasActiveBusiness(): bool
    {
        return $this->activeMemberships()->exists();
    }
}
