import { Head, router, useForm } from '@inertiajs/react';
import {
    MoreHorizontal,
    Pencil,
    Plus,
    Search,
    Tags,
    Trash2,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
    destroy as destroyCategory,
    index as categoriesIndex,
    store as storeCategory,
    update as updateCategory,
} from '@/actions/App/Http/Controllers/CategoryController';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { EmptyState } from '@/components/empty-state';
import InputError from '@/components/input-error';
import { TableRowsSkeleton } from '@/components/loading-skeletons';
import { PageHeader } from '@/components/page-header';
import { Pagination } from '@/components/pagination';
import { StatusBadge } from '@/components/status-badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { dashboard } from '@/routes';
import type { PaginatedResponse } from '@/types';

type CategoryRecord = {
    id: number;
    name: string;
    slug: string;
    description: string;
    is_active: boolean;
    products_count: number;
};

type Props = {
    categories: PaginatedResponse<CategoryRecord>;
    filters: { search: string };
    canManage: boolean;
    businessName: string;
};

export default function CategoriesIndex({
    categories,
    filters,
    canManage,
    businessName,
}: Props) {
    const [searchValue, setSearchValue] = useState(filters.search);
    const [isLoading, setIsLoading] = useState(false);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editing, setEditing] = useState<CategoryRecord | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<CategoryRecord | null>(
        null,
    );
    const [deleting, setDeleting] = useState(false);

    const form = useForm({
        name: '',
        description: '',
        is_active: true,
    });

    const applySearch = (search: string) => {
        router.get(
            categoriesIndex.url(),
            search.trim() ? { search: search.trim() } : {},
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
                onStart: () => setIsLoading(true),
                onFinish: () => setIsLoading(false),
            },
        );
    };

    const openCreate = () => {
        setEditing(null);
        form.clearErrors();
        form.setData({ name: '', description: '', is_active: true });
        setDialogOpen(true);
    };

    const openEdit = (category: CategoryRecord) => {
        setEditing(category);
        form.clearErrors();
        form.setData({
            name: category.name,
            description: category.description,
            is_active: category.is_active,
        });
        setDialogOpen(true);
    };

    const handleSubmit = (event: FormEvent) => {
        event.preventDefault();
        if (editing) {
            form.patch(updateCategory.url({ category: editing.id }), {
                preserveScroll: true,
                onSuccess: () => setDialogOpen(false),
            });
            return;
        }
        form.post(storeCategory.url(), {
            preserveScroll: true,
            onSuccess: () => setDialogOpen(false),
        });
    };

    const handleDelete = () => {
        if (!deleteTarget) {
            return;
        }
        setDeleting(true);
        router.delete(destroyCategory.url({ category: deleteTarget.id }), {
            preserveScroll: true,
            onFinish: () => {
                setDeleting(false);
                setDeleteTarget(null);
            },
        });
    };

    return (
        <>
            <Head title="Kategori" />
            <div className="flex flex-1 flex-col gap-6 px-4 py-6 md:px-6">
                <PageHeader
                    title="Kategori"
                    description={`Kelompokkan produk agar lebih mudah dicari di ${businessName}.`}
                    actions={
                        canManage ? (
                            <Button
                                size="sm"
                                onClick={openCreate}
                                data-test="create-category-button"
                            >
                                <Plus className="size-4" />
                                Tambah kategori
                            </Button>
                        ) : undefined
                    }
                />

                <form
                    onSubmit={(event) => {
                        event.preventDefault();
                        applySearch(searchValue);
                    }}
                    className="flex w-full items-center gap-2 sm:w-80"
                >
                    <div className="relative flex-1">
                        <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            value={searchValue}
                            onChange={(event) =>
                                setSearchValue(event.target.value)
                            }
                            placeholder="Cari kategori..."
                            className="h-9 pl-8 text-sm"
                        />
                    </div>
                    <Button type="submit" variant="outline" size="sm">
                        Cari
                    </Button>
                </form>

                <div className="overflow-hidden rounded-lg border border-border bg-card">
                    {isLoading ? (
                        <TableRowsSkeleton rows={5} columns={4} />
                    ) : categories.data.length === 0 ? (
                        <EmptyState
                            icon={Tags}
                            title={
                                filters.search
                                    ? 'Kategori tidak ditemukan'
                                    : 'Belum ada kategori'
                            }
                            description={
                                filters.search
                                    ? 'Coba kata kunci pencarian lain.'
                                    : 'Buat kategori seperti Minuman, Camilan, atau Pakaian untuk mempercepat filter produk.'
                            }
                            className="rounded-none border-0"
                            action={
                                filters.search ? (
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => {
                                            setSearchValue('');
                                            applySearch('');
                                        }}
                                    >
                                        Hapus pencarian
                                    </Button>
                                ) : canManage ? (
                                    <Button size="sm" onClick={openCreate}>
                                        <Plus className="size-4" />
                                        Tambah kategori
                                    </Button>
                                ) : undefined
                            }
                        />
                    ) : (
                        <>
                            <Table>
                                <TableHeader>
                                    <TableRow className="hover:bg-transparent">
                                        <TableHead>Kategori</TableHead>
                                        <TableHead className="hidden md:table-cell">
                                            Deskripsi
                                        </TableHead>
                                        <TableHead>Produk</TableHead>
                                        <TableHead>Status</TableHead>
                                        {canManage && (
                                            <TableHead className="w-12 text-right">
                                                <span className="sr-only">
                                                    Aksi
                                                </span>
                                            </TableHead>
                                        )}
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {categories.data.map((category) => (
                                        <TableRow key={category.id}>
                                            <TableCell>
                                                <span className="font-medium text-foreground">
                                                    {category.name}
                                                </span>
                                            </TableCell>
                                            <TableCell className="hidden max-w-xs truncate text-sm text-muted-foreground md:table-cell">
                                                {category.description || '—'}
                                            </TableCell>
                                            <TableCell className="text-sm text-muted-foreground tabular-nums">
                                                {category.products_count}
                                            </TableCell>
                                            <TableCell>
                                                <StatusBadge
                                                    active={category.is_active}
                                                />
                                            </TableCell>
                                            {canManage && (
                                                <TableCell className="text-right">
                                                    <DropdownMenu>
                                                        <DropdownMenuTrigger
                                                            asChild
                                                        >
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                className="size-8"
                                                            >
                                                                <MoreHorizontal className="size-4" />
                                                            </Button>
                                                        </DropdownMenuTrigger>
                                                        <DropdownMenuContent align="end">
                                                            <DropdownMenuItem
                                                                onClick={() =>
                                                                    openEdit(
                                                                        category,
                                                                    )
                                                                }
                                                            >
                                                                <Pencil className="size-3.5" />
                                                                Ubah kategori
                                                            </DropdownMenuItem>
                                                            <DropdownMenuSeparator />
                                                            <DropdownMenuItem
                                                                variant="destructive"
                                                                onClick={() =>
                                                                    setDeleteTarget(
                                                                        category,
                                                                    )
                                                                }
                                                            >
                                                                <Trash2 className="size-3.5" />
                                                                Hapus
                                                            </DropdownMenuItem>
                                                        </DropdownMenuContent>
                                                    </DropdownMenu>
                                                </TableCell>
                                            )}
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                            <Pagination data={categories} />
                        </>
                    )}
                </div>
            </div>

            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>
                            {editing ? 'Ubah kategori' : 'Tambah kategori'}
                        </DialogTitle>
                        <DialogDescription>
                            Kategori membantu mengelompokkan produk di katalog
                            dan halaman kasir (POS).
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="grid gap-2">
                            <Label htmlFor="cat-name">Nama</Label>
                            <Input
                                id="cat-name"
                                value={form.data.name}
                                onChange={(event) =>
                                    form.setData('name', event.target.value)
                                }
                                placeholder="cth. Minuman"
                                required
                            />
                            <InputError message={form.errors.name} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="cat-desc">
                                Deskripsi{' '}
                                <span className="text-muted-foreground">
                                    (opsional)
                                </span>
                            </Label>
                            <Textarea
                                id="cat-desc"
                                value={form.data.description}
                                onChange={(event) =>
                                    form.setData(
                                        'description',
                                        event.target.value,
                                    )
                                }
                                rows={2}
                            />
                            <InputError message={form.errors.description} />
                        </div>

                        <div className="flex items-center gap-2.5">
                            <Checkbox
                                id="cat-active"
                                checked={form.data.is_active}
                                onCheckedChange={(checked) =>
                                    form.setData('is_active', checked === true)
                                }
                            />
                            <Label
                                htmlFor="cat-active"
                                className="cursor-pointer font-normal"
                            >
                                Aktif di filter Kasir (POS)
                            </Label>
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setDialogOpen(false)}
                                disabled={form.processing}
                            >
                                Batal
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                {form.processing && <Spinner />}
                                {editing ? 'Simpan perubahan' : 'Buat kategori'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <ConfirmDialog
                open={deleteTarget !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setDeleteTarget(null);
                    }
                }}
                title="Hapus kategori"
                description={
                    deleteTarget
                        ? `Hapus "${deleteTarget.name}"? Produk dalam kategori ini tetap tersimpan di katalog tanpa kategori.`
                        : ''
                }
                confirmLabel="Hapus kategori"
                variant="destructive"
                processing={deleting}
                onConfirm={handleDelete}
            />
        </>
    );
}

CategoriesIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Kategori', href: categoriesIndex.url() },
    ],
};
