<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\Business;
use App\Models\User;
use App\Support\TenantContext;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

class AuditLogger
{
    /**
     * Sensitive attribute keys stripped recursively from audit snapshots.
     *
     * @var array<int, string>
     */
    private const REDACTED_KEYS = [
        'password',
        'password_confirmation',
        'current_password',
        'two_factor_secret',
        'two_factor_recovery_codes',
        'remember_token',
        'token',
        'secret',
    ];

    public function __construct(private readonly TenantContext $tenant) {}

    /**
     * @param  array<string, mixed>|null  $oldValues
     * @param  array<string, mixed>|null  $newValues
     */
    public function log(
        string $action,
        string $description,
        ?Model $entity = null,
        ?array $oldValues = null,
        ?array $newValues = null,
        ?Business $business = null,
        ?User $actor = null,
        ?Request $request = null,
    ): ?AuditLog {
        $resolvedBusiness = $business ?? $this->tenant->business();
        if ($resolvedBusiness === null) {
            return null;
        }

        $httpRequest = $request ?? (app()->bound('request') ? app('request') : null);
        $resolvedActor = $actor ?? ($httpRequest instanceof Request ? $httpRequest->user() : null);
        $ipAddress = $httpRequest instanceof Request ? $httpRequest->ip() : null;
        $userAgent = $httpRequest instanceof Request
            ? mb_substr((string) ($httpRequest->userAgent() ?? ''), 0, 500)
            : null;

        return $this->tenant->runForBusiness($resolvedBusiness, static fn (): AuditLog => AuditLog::create([
            'business_id' => $resolvedBusiness->id,
            'actor_id' => $resolvedActor?->id,
            'actor_name' => $resolvedActor !== null ? $resolvedActor->name : 'Sistem',
            'action' => $action,
            'entity_type' => $entity !== null ? class_basename($entity) : null,
            'entity_id' => $entity !== null ? (int) $entity->getKey() : null,
            'description' => mb_substr($description, 0, 255),
            'old_values' => $oldValues !== null ? self::redact($oldValues) : null,
            'new_values' => $newValues !== null ? self::redact($newValues) : null,
            'ip_address' => $ipAddress,
            'user_agent' => $userAgent !== '' ? $userAgent : null,
            'created_at' => now(),
        ]));
    }

    /**
     * @param  array<string, mixed>  $values
     * @return array<string, mixed>
     */
    public static function redact(array $values): array
    {
        $clean = [];

        foreach ($values as $key => $value) {
            if (in_array(strtolower((string) $key), self::REDACTED_KEYS, true)) {
                $clean[$key] = '[redacted]';

                continue;
            }

            if (is_array($value)) {
                $clean[$key] = self::redact($value);

                continue;
            }

            $clean[$key] = $value;
        }

        return $clean;
    }
}
