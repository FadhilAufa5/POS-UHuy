<?php

namespace App\Http\Controllers;

use App\Http\Requests\Pos\StoreCustomerRequest;
use App\Http\Requests\Pos\UpdateCustomerRequest;
use App\Models\Customer;
use App\Services\AuditLogger;
use App\Support\TenantContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class CustomerController extends Controller
{
    public function index(Request $request, TenantContext $tenant): Response
    {
        Gate::authorize('viewAny', Customer::class);

        $search = trim($request->string('search')->toString());

        $customers = Customer::query()
            ->withCount('sales')
            ->when($search !== '', function ($query) use ($search): void {
                $like = '%'.$search.'%';
                $query->where(function ($nested) use ($like): void {
                    $nested->where('name', 'like', $like)
                        ->orWhere('email', 'like', $like)
                        ->orWhere('phone', 'like', $like);
                });
            })
            ->orderBy('name')
            ->orderBy('id')
            ->paginate(15)
            ->withQueryString()
            ->through(static fn (Customer $customer): array => [
                'id' => $customer->id,
                'name' => $customer->name,
                'email' => $customer->email ?? '',
                'phone' => $customer->phone ?? '',
                'address' => $customer->address ?? '',
                'notes' => $customer->notes ?? '',
                'is_active' => $customer->is_active,
                'sales_count' => $customer->sales_count,
            ]);

        return Inertia::render('customers/index', [
            'customers' => $customers,
            'filters' => [
                'search' => $search,
            ],
            'canManage' => $request->user()?->can('create', Customer::class) ?? false,
            'businessName' => $tenant->businessOrFail()->name,
        ]);
    }

    public function store(StoreCustomerRequest $request, AuditLogger $audit): RedirectResponse
    {
        $validated = $request->validated();

        $customer = Customer::create([
            'name' => trim((string) $validated['name']),
            'email' => $this->nullableTrim($validated['email'] ?? null),
            'phone' => $this->nullableTrim($validated['phone'] ?? null),
            'address' => $this->nullableTrim($validated['address'] ?? null),
            'notes' => $this->nullableTrim($validated['notes'] ?? null),
            'is_active' => array_key_exists('is_active', $validated) ? (bool) $validated['is_active'] : true,
        ]);

        $audit->log(
            action: 'customer.created',
            description: "Menambahkan pelanggan {$customer->name}.",
            entity: $customer,
            newValues: $customer->only(['name', 'email', 'phone']),
        );

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Pelanggan {$customer->name} berhasil ditambahkan.",
        ]);

        return back();
    }

    public function update(UpdateCustomerRequest $request, Customer $customer, AuditLogger $audit): RedirectResponse
    {
        $validated = $request->validated();
        $oldValues = $customer->only(['name', 'email', 'phone', 'is_active']);

        $customer->update([
            'name' => trim((string) $validated['name']),
            'email' => $this->nullableTrim($validated['email'] ?? null),
            'phone' => $this->nullableTrim($validated['phone'] ?? null),
            'address' => $this->nullableTrim($validated['address'] ?? null),
            'notes' => $this->nullableTrim($validated['notes'] ?? null),
            'is_active' => array_key_exists('is_active', $validated) ? (bool) $validated['is_active'] : $customer->is_active,
        ]);

        $audit->log(
            action: 'customer.updated',
            description: "Memperbarui pelanggan {$customer->name}.",
            entity: $customer,
            oldValues: $oldValues,
            newValues: $customer->only(['name', 'email', 'phone', 'is_active']),
        );

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Pelanggan {$customer->name} berhasil diperbarui.",
        ]);

        return to_route('customers.index');
    }

    public function destroy(Customer $customer, AuditLogger $audit): RedirectResponse
    {
        Gate::authorize('delete', $customer);

        $name = $customer->name;
        $customer->delete();

        $audit->log(
            action: 'customer.deleted',
            description: "Menghapus pelanggan {$name}.",
            entity: $customer,
            oldValues: ['name' => $name],
        );

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Pelanggan {$name} berhasil dihapus.",
        ]);

        return to_route('customers.index');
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
