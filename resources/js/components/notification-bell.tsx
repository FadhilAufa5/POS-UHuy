import { Link, router, usePage } from '@inertiajs/react';
import { Bell, CheckCheck } from 'lucide-react';
import {
    index as notificationsIndex,
    markAllRead,
    markRead,
} from '@/actions/App/Http/Controllers/NotificationController';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import type { NotificationItem } from '@/types';

export function NotificationBell() {
    const { notifications } = usePage().props;
    const unreadCount = notifications?.unreadCount ?? 0;
    const items = notifications?.items ?? [];

    const handleMarkAllRead = () => {
        if (unreadCount === 0) {
            return;
        }

        router.post(
            markAllRead.url(),
            {},
            {
                preserveScroll: true,
            },
        );
    };

    const handleItemClick = (item: NotificationItem) => {
        const navigate = () => {
            if (item.actionUrl) {
                router.visit(item.actionUrl);
            }
        };

        if (!item.readAt) {
            router.patch(
                markRead.url({ notification: item.id }),
                {},
                {
                    preserveScroll: true,
                    onSuccess: navigate,
                },
            );
            return;
        }

        navigate();
    };

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="relative size-9 text-muted-foreground hover:text-foreground"
                    aria-label={
                        unreadCount > 0
                            ? `Notifikasi (${unreadCount} belum dibaca)`
                            : 'Notifikasi'
                    }
                    data-test="notification-bell-trigger"
                >
                    <Bell className="size-4" />
                    {unreadCount > 0 && (
                        <span className="absolute top-1.5 right-1.5 flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] leading-4 font-semibold text-primary-foreground tabular-nums">
                            {unreadCount > 9 ? '9+' : unreadCount}
                        </span>
                    )}
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
                align="end"
                sideOffset={6}
                className="w-80 max-w-[calc(100vw-2rem)] p-0 sm:w-96"
            >
                <div className="flex items-center justify-between px-3 py-2.5">
                    <DropdownMenuLabel className="p-0 text-sm font-medium">
                        Notifikasi
                        {unreadCount > 0 && (
                            <span className="ml-1.5 text-xs font-normal text-muted-foreground tabular-nums">
                                ({unreadCount} belum dibaca)
                            </span>
                        )}
                    </DropdownMenuLabel>
                    {unreadCount > 0 && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={handleMarkAllRead}
                            className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                        >
                            <CheckCheck className="size-3.5" />
                            Tandai semua dibaca
                        </Button>
                    )}
                </div>
                <DropdownMenuSeparator className="m-0" />

                {items.length === 0 ? (
                    <div className="flex flex-col items-center justify-center px-4 py-8 text-center">
                        <Bell className="mb-2 size-5 text-muted-foreground/60" />
                        <p className="text-sm font-medium text-foreground">
                            Semua sudah dibaca
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            Pembaruan ruang kerja akan muncul di sini.
                        </p>
                    </div>
                ) : (
                    <div className="max-h-80 divide-y divide-border overflow-y-auto">
                        {items.map((item) => (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => handleItemClick(item)}
                                className={cn(
                                    'flex w-full items-start gap-2.5 px-3 py-3 text-left transition-colors hover:bg-muted/60',
                                    !item.readAt && 'bg-muted/30',
                                )}
                            >
                                <span
                                    className={cn(
                                        'mt-1.5 size-2 shrink-0 rounded-full',
                                        item.readAt
                                            ? 'bg-transparent'
                                            : 'bg-primary',
                                    )}
                                />
                                <div className="min-w-0 flex-1 space-y-0.5">
                                    <div className="flex items-baseline justify-between gap-2">
                                        <p className="truncate text-xs font-medium text-foreground">
                                            {item.title}
                                        </p>
                                        {item.createdAtDiff && (
                                            <span className="shrink-0 text-[11px] text-muted-foreground">
                                                {item.createdAtDiff}
                                            </span>
                                        )}
                                    </div>
                                    <p className="line-clamp-2 text-xs text-muted-foreground">
                                        {item.message}
                                    </p>
                                </div>
                            </button>
                        ))}
                    </div>
                )}

                <DropdownMenuSeparator className="m-0" />
                <div className="p-1.5">
                    <Button
                        variant="ghost"
                        size="sm"
                        className="w-full justify-center text-xs"
                        asChild
                    >
                        <Link href={notificationsIndex.url()}>
                            Lihat semua notifikasi
                        </Link>
                    </Button>
                </div>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
