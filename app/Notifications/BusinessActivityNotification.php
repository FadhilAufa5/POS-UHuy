<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;

class BusinessActivityNotification extends Notification
{
    public function __construct(
        public ?int $businessId,
        public string $title,
        public string $message,
        public string $category = 'system',
        public ?string $actionUrl = null,
    ) {}

    /**
     * Get the notification's delivery channels.
     *
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /**
     * Get the array representation of the notification.
     *
     * @return array{business_id: int|null, title: string, message: string, category: string, action_url: string|null}
     */
    public function toArray(object $notifiable): array
    {
        return [
            'business_id' => $this->businessId,
            'title' => $this->title,
            'message' => $this->message,
            'category' => $this->category,
            'action_url' => $this->actionUrl,
        ];
    }
}
