<?php

namespace App\Models;

use App\Enums\BusinessRole;
use App\Enums\MembershipStatus;
use App\Enums\Permission;
use App\Models\Concerns\BelongsToBusiness;
use Database\Factories\BusinessMembershipFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $business_id
 * @property int $user_id
 * @property BusinessRole $role
 * @property MembershipStatus $status
 * @property Carbon|null $joined_at
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read Business $business
 * @property-read User $user
 */
#[Fillable(['business_id', 'user_id', 'role', 'status', 'joined_at'])]
class BusinessMembership extends Model
{
    /** @use HasFactory<BusinessMembershipFactory> */
    use BelongsToBusiness, HasFactory;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'role' => BusinessRole::class,
            'status' => MembershipStatus::class,
            'joined_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @param  Builder<self>  $query
     * @return Builder<self>
     */
    public function scopeActive(Builder $query): Builder
    {
        return $query->where('status', MembershipStatus::Active->value);
    }

    public function isActive(): bool
    {
        return $this->status === MembershipStatus::Active;
    }

    public function isOwner(): bool
    {
        return $this->role === BusinessRole::Owner;
    }

    public function hasPermission(Permission $permission): bool
    {
        return $this->isActive() && $this->role->hasPermission($permission);
    }
}
