<?php

namespace App\Http\Controllers;

use App\Enums\Permission;
use App\Models\AuditLog;
use App\Support\TenantContext;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class AuditLogController extends Controller
{
    public function index(Request $request, TenantContext $tenant): Response
    {
        Gate::authorize(Permission::AuditView->value);

        $search = trim($request->string('search')->toString());
        $actionFilter = trim($request->string('action')->toString());

        $logs = AuditLog::query()
            ->when($actionFilter !== '' && $actionFilter !== 'all', fn ($q) => $q->where('action', 'like', $actionFilter.'%'))
            ->when($search !== '', function ($q) use ($search): void {
                $like = '%'.$search.'%';
                $q->where(function ($nested) use ($like): void {
                    $nested->where('description', 'like', $like)
                        ->orWhere('action', 'like', $like)
                        ->orWhere('actor_name', 'like', $like);
                });
            })
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate(25)
            ->withQueryString()
            ->through(static fn (AuditLog $log): array => [
                'id' => $log->id,
                'actor_name' => $log->actor_name ?? 'Sistem',
                'action' => $log->action,
                'entity_type' => $log->entity_type,
                'entity_id' => $log->entity_id,
                'description' => $log->description,
                'old_values' => $log->old_values,
                'new_values' => $log->new_values,
                'ip_address' => $log->ip_address,
                'created_at' => $log->created_at?->toISOString(),
            ]);

        return Inertia::render('audit/index', [
            'logs' => $logs,
            'filters' => [
                'search' => $search,
                'action' => $actionFilter !== '' ? $actionFilter : 'all',
            ],
            'actionGroups' => [
                ['value' => 'all', 'label' => 'Semua aktivitas'],
                ['value' => 'business.', 'label' => 'Bisnis'],
                ['value' => 'outlet.', 'label' => 'Outlet'],
                ['value' => 'team.', 'label' => 'Tim & akses'],
                ['value' => 'product.', 'label' => 'Produk'],
                ['value' => 'category.', 'label' => 'Kategori'],
                ['value' => 'inventory.', 'label' => 'Inventori'],
                ['value' => 'opname.', 'label' => 'Stok opname'],
                ['value' => 'sale.', 'label' => 'Penjualan'],
                ['value' => 'customer.', 'label' => 'Pelanggan'],
            ],
            'businessName' => $tenant->businessOrFail()->name,
        ]);
    }
}
