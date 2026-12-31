<?php

namespace App\Models;

use App\Models\Concerns\BelongsToBusiness;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;
use LogicException;

/**
 * Append-only audit log for sensitive tenant operations.
 *
 * @property int $id
 * @property int $business_id
 * @property int|null $actor_id
 * @property string|null $actor_name
 * @property string $action
 * @property string|null $entity_type
 * @property int|null $entity_id
 * @property string $description
 * @property array<string, mixed>|null $old_values
 * @property array<string, mixed>|null $new_values
 * @property string|null $ip_address
 * @property string|null $user_agent
 * @property Carbon|null $created_at
 * @property-read Business $business
 * @property-read User|null $actor
 */
#[Fillable([
    'business_id',
    'actor_id',
    'actor_name',
    'action',
    'entity_type',
    'entity_id',
    'description',
    'old_values',
    'new_values',
    'ip_address',
    'user_agent',
    'created_at',
])]
class AuditLog extends Model
{
    use BelongsToBusiness;

    public const UPDATED_AT = null;

    protected static function booted(): void
    {
        static::updating(static function (): void {
            throw new LogicException('Audit logs are immutable records and cannot be updated.');
        });

        static::deleting(static function (): void {
            throw new LogicException('Audit logs are immutable records and cannot be deleted.');
        });
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'old_values' => 'array',
            'new_values' => 'array',
            'created_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_id');
    }
}
