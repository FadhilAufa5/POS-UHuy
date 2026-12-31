<?php

namespace App\Http\Controllers;

use App\Support\NotificationQuery;
use App\Support\TenantContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Notifications\DatabaseNotification;
use Inertia\Inertia;
use Inertia\Response;

class NotificationController extends Controller
{
    public function index(Request $request, TenantContext $tenant): Response
    {
        $filter = $request->string('filter')->toString();
        $user = $request->user();
        $businessId = $tenant->businessId();

        $query = NotificationQuery::forUser($user, $businessId);

        $unreadCount = (clone $query)->whereNull('read_at')->count();
        $totalCount = (clone $query)->count();

        $notifications = (clone $query)
            ->when($filter === 'unread', fn ($q) => $q->whereNull('read_at'))
            ->latest()
            ->paginate(15)
            ->withQueryString()
            ->through(static fn (DatabaseNotification $notification): array => NotificationQuery::serialize($notification));

        return Inertia::render('notifications/index', [
            'items' => $notifications,
            'filter' => $filter === 'unread' ? 'unread' : 'all',
            'unreadCount' => $unreadCount,
            'totalCount' => $totalCount,
        ]);
    }

    public function markRead(Request $request, string $notification, TenantContext $tenant): RedirectResponse
    {
        $record = NotificationQuery::forUser($request->user(), $tenant->businessId())
            ->whereKey($notification)
            ->firstOrFail();

        if ($record->read_at === null) {
            $record->markAsRead();
        }

        return back();
    }

    public function markAllRead(Request $request, TenantContext $tenant): RedirectResponse
    {
        NotificationQuery::forUser($request->user(), $tenant->businessId())
            ->whereNull('read_at')
            ->update(['read_at' => now()]);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Semua notifikasi ditandai sudah dibaca.',
        ]);

        return back();
    }
}
