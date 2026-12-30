<?php

namespace App\Http\Controllers;

use App\Http\Requests\Outlet\StoreOutletRequest;
use App\Http\Requests\Outlet\UpdateOutletRequest;
use App\Models\Outlet;
use App\Notifications\BusinessActivityNotification;
use App\Support\TenantContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class OutletController extends Controller
{
    public function index(Request $request, TenantContext $tenant): Response
    {
        Gate::authorize('viewAny', Outlet::class);

        $search = trim($request->string('search')->toString());
        $status = $request->string('status')->toString();

        $outlets = Outlet::query()
            ->when($search !== '', function ($query) use ($search): void {
                $like = '%'.$search.'%';
                $query->where(function ($nested) use ($like): void {
                    $nested->where('name', 'like', $like)
                        ->orWhere('code', 'like', $like)
                        ->orWhere('city', 'like', $like);
                });
            })
            ->when($status === 'active', fn ($query) => $query->where('is_active', true))
            ->when($status === 'inactive', fn ($query) => $query->where('is_active', false))
            ->orderByDesc('is_primary')
            ->orderBy('name')
            ->orderBy('id')
            ->paginate(10)
            ->withQueryString()
            ->through(static fn (Outlet $outlet): array => [
                'id' => $outlet->id,
                'name' => $outlet->name,
                'code' => $outlet->code,
                'phone' => $outlet->phone ?? '',
                'address' => $outlet->address ?? '',
                'city' => $outlet->city ?? '',
                'state' => $outlet->state ?? '',
                'postal_code' => $outlet->postal_code ?? '',
                'is_primary' => $outlet->is_primary,
                'is_active' => $outlet->is_active,
                'created_at' => $outlet->created_at?->toISOString(),
            ]);

        $business = $tenant->businessOrFail();

        return Inertia::render('outlets/index', [
            'outlets' => $outlets,
            'filters' => [
                'search' => $search,
                'status' => in_array($status, ['active', 'inactive'], true) ? $status : 'all',
            ],
            'summary' => [
                'total' => Outlet::query()->count(),
                'active' => Outlet::query()->active()->count(),
                'inactive' => Outlet::query()->where('is_active', false)->count(),
            ],
            'canManage' => $request->user()?->can('create', Outlet::class) ?? false,
            'businessName' => $business->name,
        ]);
    }

    public function store(StoreOutletRequest $request, TenantContext $tenant): RedirectResponse
    {
        $validated = $request->validated();
        $business = $tenant->businessOrFail();

        $outlet = DB::transaction(function () use ($validated): Outlet {
            $hasExistingPrimary = Outlet::query()->where('is_primary', true)->exists();
            $makePrimary = (bool) ($validated['is_primary'] ?? false) || ! $hasExistingPrimary;
            $isActive = $makePrimary ? true : (bool) ($validated['is_active'] ?? true);

            if ($makePrimary) {
                Outlet::query()->where('is_primary', true)->update(['is_primary' => false]);
            }

            return Outlet::create([
                'name' => trim((string) $validated['name']),
                'code' => (string) $validated['code'],
                'phone' => $this->nullableTrim($validated['phone'] ?? null),
                'address' => $this->nullableTrim($validated['address'] ?? null),
                'city' => $this->nullableTrim($validated['city'] ?? null),
                'state' => $this->nullableTrim($validated['state'] ?? null),
                'postal_code' => $this->nullableTrim($validated['postal_code'] ?? null),
                'is_primary' => $makePrimary,
                'is_active' => $isActive,
            ]);
        });

        $request->user()->notify(new BusinessActivityNotification(
            businessId: $business->id,
            title: 'Outlet created',
            message: "{$outlet->name} ({$outlet->code}) was added to {$business->name}.",
            category: 'outlet',
            actionUrl: route('outlets.index', absolute: false),
        ));

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Outlet {$outlet->name} created.",
        ]);

        return to_route('outlets.index');
    }

    public function update(UpdateOutletRequest $request, Outlet $outlet): RedirectResponse
    {
        $validated = $request->validated();
        $isActive = array_key_exists('is_active', $validated)
            ? (bool) $validated['is_active']
            : $outlet->is_active;

        if ($outlet->is_primary && ! $isActive) {
            throw ValidationException::withMessages([
                'is_active' => 'Set another outlet as primary before deactivating this outlet.',
            ]);
        }

        $outlet->update([
            'name' => trim((string) $validated['name']),
            'code' => (string) $validated['code'],
            'phone' => $this->nullableTrim($validated['phone'] ?? null),
            'address' => $this->nullableTrim($validated['address'] ?? null),
            'city' => $this->nullableTrim($validated['city'] ?? null),
            'state' => $this->nullableTrim($validated['state'] ?? null),
            'postal_code' => $this->nullableTrim($validated['postal_code'] ?? null),
            'is_active' => $isActive,
        ]);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Outlet {$outlet->name} updated.",
        ]);

        return to_route('outlets.index');
    }

    public function setPrimary(Outlet $outlet): RedirectResponse
    {
        Gate::authorize('update', $outlet);

        DB::transaction(function () use ($outlet): void {
            Outlet::query()->lockForUpdate()->where('is_primary', true)->update(['is_primary' => false]);

            $outlet->forceFill([
                'is_primary' => true,
                'is_active' => true,
            ])->save();
        });

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "{$outlet->name} is now your primary outlet.",
        ]);

        return to_route('outlets.index');
    }

    public function destroy(Outlet $outlet): RedirectResponse
    {
        Gate::authorize('delete', $outlet);

        DB::transaction(function () use ($outlet): void {
            $totalOutlets = Outlet::query()->lockForUpdate()->count();

            if ($totalOutlets <= 1) {
                throw ValidationException::withMessages([
                    'outlet' => 'A business must keep at least one outlet.',
                ]);
            }

            if ($outlet->is_primary) {
                throw ValidationException::withMessages([
                    'outlet' => 'Assign another primary outlet before deleting this one.',
                ]);
            }

            $outlet->delete();
        });

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Outlet {$outlet->name} deleted.",
        ]);

        return to_route('outlets.index');
    }

    private function nullableTrim(mixed $value): ?string
    {
        if (! is_string($value)) {
            return null;
        }

        $trimmed = trim($value);

        return $trimmed === '' ? null : $trimmed;
    }
}
