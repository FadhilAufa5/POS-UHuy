export type NotificationItem = {
    id: string;
    title: string;
    message: string;
    category: string;
    actionUrl: string | null;
    readAt: string | null;
    createdAt: string | null;
    createdAtDiff: string | null;
};

export type NotificationsShared = {
    unreadCount: number;
    items: NotificationItem[];
};
