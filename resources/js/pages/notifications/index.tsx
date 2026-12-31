import { Head, router } from '@inertiajs/react';
import { Bell, Check, CheckCheck } from 'lucide-react';
import {
    index as notificationsIndex,
    markAllRead,
    markRead,
} from '@/actions/App/Http/Controllers/NotificationController';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { Pagination } from '@/components/pagination';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { dashboard } from '@/routes';
import type { NotificationItem, PaginatedResponse } from '@/types';

type Props = {
    items: PaginatedResponse<NotificationItem>;
    filter: 'all' | 'unread';
    unreadCount: number;
    totalCount: number;
};

export default function NotificationsIndex({
    items,
    filter,
    unreadCount,
    totalCount,
}: Props) {
    const switchFilter = (next: 'all' | 'unread') => {
        router.get(
            notificationsIndex.url(),
            next === 'unread' ? { filter: 'unread' } : {},
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    const handleMarkRead = (item: NotificationItem) => {
        router.patch(
            markRead.url({ notification: item.id }),
            {},
            { preserveScroll: true },
        );
    };

    const handleOpenItem = (item: NotificationItem) => {
        const navigate = () => {
            if (item.actionUrl) {
                router.visit(item.actionUrl);
            }
        };

        if (!item.readAt) {
            router.patch(
                markRead.url({ notification: item.id }),
                {},
                { preserveScroll: true, onSuccess: navigate },
            );
            return;
        }

        navigate();
    };

    const handleMarkAllRead = () => {
        router.post(markAllRead.url(), {}, { preserveScroll: true });
    };

    return (
        <>
            <Head title="Notifikasi" />
            <div className="flex flex-1 flex-col gap-6 px-4 py-6 md:px-6">
                <PageHeader
                    title="Notifikasi"
                    description="Pembaruan aktivitas untuk ruang kerja bisnis aktif dan akun Anda."
                    actions={
                        unreadCount > 0 ? (
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={handleMarkAllRead}
                            >
                                <CheckCheck className="size-4" />
                                Tandai semua dibaca
                            </Button>
                        ) : undefined
                    }
                />

                <div className="flex flex-wrap items-center gap-1 self-start rounded-lg border border-border bg-card p-1">
                    <button
                        type="button"
                        onClick={() => switchFilter('all')}
                        className={cn(
                            'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                            filter === 'all'
                                ? 'bg-primary text-primary-foreground'
                                : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                        )}
                    >
                        Semua
                        <span className="tabular-nums opacity-75">
                            {totalCount}
                        </span>
                    </button>
                    <button
                        type="button"
                        onClick={() => switchFilter('unread')}
                        className={cn(
                            'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                            filter === 'unread'
                                ? 'bg-primary text-primary-foreground'
                                : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                        )}
                    >
                        Belum dibaca
                        <span className="tabular-nums opacity-75">
                            {unreadCount}
                        </span>
                    </button>
                </div>

                <div className="overflow-hidden rounded-lg border border-border bg-card">
                    {items.data.length === 0 ? (
                        <EmptyState
                            icon={Bell}
                            title={
                                filter === 'unread'
                                    ? 'Tidak ada notifikasi belum dibaca'
                                    : 'Belum ada notifikasi'
                            }
                            description={
                                filter === 'unread'
                                    ? 'Semua peringatan di ruang kerja ini sudah Anda baca.'
                                    : 'Pembaruan tentang bisnis, outlet, stok, dan tim akan tampil di sini.'
                            }
                            className="rounded-none border-0"
                        />
                    ) : (
                        <>
                            <ul className="divide-y divide-border">
                                {items.data.map((item) => (
                                    <li
                                        key={item.id}
                                        className={cn(
                                            'flex flex-col gap-3 px-5 py-4 transition-colors sm:flex-row sm:items-center sm:justify-between',
                                            !item.readAt && 'bg-muted/25',
                                        )}
                                    >
                                        <div className="flex min-w-0 items-start gap-3">
                                            <span
                                                className={cn(
                                                    'mt-2 size-2 shrink-0 rounded-full',
                                                    item.readAt
                                                        ? 'bg-transparent'
                                                        : 'bg-primary',
                                                )}
                                            />
                                            <div className="min-w-0 space-y-0.5">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <p className="text-sm font-medium text-foreground">
                                                        {item.title}
                                                    </p>
                                                    <span className="text-xs text-muted-foreground">
                                                        {item.createdAtDiff}
                                                    </span>
                                                </div>
                                                <p className="text-sm text-muted-foreground">
                                                    {item.message}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="flex shrink-0 items-center gap-2 pl-5 sm:pl-0">
                                            {item.actionUrl && (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() =>
                                                        handleOpenItem(item)
                                                    }
                                                >
                                                    Buka
                                                </Button>
                                            )}
                                            {!item.readAt && (
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() =>
                                                        handleMarkRead(item)
                                                    }
                                                >
                                                    <Check className="size-3.5" />
                                                    Tandai dibaca
                                                </Button>
                                            )}
                                        </div>
                                    </li>
                                ))}
                            </ul>
                            <Pagination data={items} />
                        </>
                    )}
                </div>
            </div>
        </>
    );
}

NotificationsIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Notifikasi', href: notificationsIndex.url() },
    ],
};
