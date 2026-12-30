<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Notifications\DatabaseNotification;

class NotificationQuery
{
    /**
     * Scope database notifications to the authenticated user and active business (or global user notices).
     *
     * @return MorphMany<DatabaseNotification, User>
     */
    public static function forUser(User $user, ?int $businessId): MorphMany
    {
        return $user->notifications()
            ->where(function ($query) use ($businessId): void {
                if ($businessId !== null) {
                    $query->where('data->business_id', $businessId)
                        ->orWhereNull('data->business_id');
                } else {
                    $query->whereNull('data->business_id');
                }
            });
    }

    /**
     * @return array{id: string, title: string, message: string, category: string, actionUrl: string|null, readAt: string|null, createdAt: string|null, createdAtDiff: string|null}
     */
    public static function serialize(DatabaseNotification $notification): array
    {
        /** @var array<string, mixed> $data */
        $data = $notification->data;

        return [
            'id' => $notification->id,
            'title' => (string) ($data['title'] ?? 'Notification'),
            'message' => (string) ($data['message'] ?? ''),
            'category' => (string) ($data['category'] ?? 'system'),
            'actionUrl' => isset($data['action_url']) && is_string($data['action_url']) ? $data['action_url'] : null,
            'readAt' => $notification->read_at?->toISOString(),
            'createdAt' => $notification->created_at?->toISOString(),
            'createdAtDiff' => $notification->created_at?->diffForHumans(),
        ];
    }
}
