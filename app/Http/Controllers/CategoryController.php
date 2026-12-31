<?php

namespace App\Http\Controllers;

use App\Http\Requests\Catalog\StoreCategoryRequest;
use App\Http\Requests\Catalog\UpdateCategoryRequest;
use App\Models\Category;
use App\Services\AuditLogger;
use App\Support\TenantContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class CategoryController extends Controller
{
    public function index(Request $request, TenantContext $tenant): Response
    {
        Gate::authorize('viewAny', Category::class);

        $search = trim($request->string('search')->toString());

        $categories = Category::query()
            ->withCount('products')
            ->when($search !== '', function ($query) use ($search): void {
                $like = '%'.$search.'%';
                $query->where('name', 'like', $like);
            })
            ->orderBy('name')
            ->orderBy('id')
            ->paginate(12)
            ->withQueryString()
            ->through(static fn (Category $category): array => [
                'id' => $category->id,
                'name' => $category->name,
                'slug' => $category->slug,
                'description' => $category->description ?? '',
                'is_active' => $category->is_active,
                'products_count' => $category->products_count,
            ]);

        return Inertia::render('categories/index', [
            'categories' => $categories,
            'filters' => [
                'search' => $search,
            ],
            'canManage' => $request->user()?->can('create', Category::class) ?? false,
            'businessName' => $tenant->businessOrFail()->name,
        ]);
    }

    public function store(StoreCategoryRequest $request, TenantContext $tenant, AuditLogger $audit): RedirectResponse
    {
        $validated = $request->validated();
        $business = $tenant->businessOrFail();
        $name = trim((string) $validated['name']);

        $category = Category::create([
            'name' => $name,
            'slug' => Category::generateUniqueSlug($name, $business->id),
            'description' => isset($validated['description']) && is_string($validated['description']) && trim($validated['description']) !== ''
                ? trim($validated['description'])
                : null,
            'is_active' => (bool) ($validated['is_active'] ?? true),
        ]);

        $audit->log(
            action: 'category.created',
            description: "Membuat kategori {$category->name}.",
            entity: $category,
            newValues: $category->only(['name', 'is_active']),
        );

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Kategori {$name} berhasil dibuat.",
        ]);

        return to_route('categories.index');
    }

    public function update(UpdateCategoryRequest $request, Category $category, TenantContext $tenant, AuditLogger $audit): RedirectResponse
    {
        $validated = $request->validated();
        $business = $tenant->businessOrFail();
        $name = trim((string) $validated['name']);
        $oldValues = $category->only(['name', 'is_active']);

        $category->update([
            'name' => $name,
            'slug' => $name !== $category->name
                ? Category::generateUniqueSlug($name, $business->id, $category->id)
                : $category->slug,
            'description' => isset($validated['description']) && is_string($validated['description']) && trim($validated['description']) !== ''
                ? trim($validated['description'])
                : null,
            'is_active' => array_key_exists('is_active', $validated)
                ? (bool) $validated['is_active']
                : $category->is_active,
        ]);

        $audit->log(
            action: 'category.updated',
            description: "Memperbarui kategori {$category->name}.",
            entity: $category,
            oldValues: $oldValues,
            newValues: $category->only(['name', 'is_active']),
        );

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Kategori {$category->name} berhasil diperbarui.",
        ]);

        return to_route('categories.index');
    }

    public function destroy(Category $category, AuditLogger $audit): RedirectResponse
    {
        Gate::authorize('delete', $category);

        $name = $category->name;

        DB::transaction(static function () use ($category, $name, $audit): void {
            $category->products()->update(['category_id' => null]);
            $category->delete();

            $audit->log(
                action: 'category.deleted',
                description: "Menghapus kategori {$name}.",
                entity: $category,
                oldValues: ['name' => $name],
            );
        });

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Kategori {$name} dihapus. Produk terkait tetap tersimpan tanpa kategori.",
        ]);

        return to_route('categories.index');
    }
}
