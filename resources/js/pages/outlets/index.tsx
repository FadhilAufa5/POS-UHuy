import { Head, router, useForm } from '@inertiajs/react';
import {
    MoreHorizontal,
    Pencil,
    Plus,
    Search,
    Star,
    Store,
    Trash2,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
    destroy as destroyOutlet,
    index as outletsIndex,
    setPrimary,
    store as storeOutlet,
    update as updateOutlet,
} from '@/actions/App/Http/Controllers/OutletController';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { EmptyState } from '@/components/empty-state';
import InputError from '@/components/input-error';
import { TableRowsSkeleton } from '@/components/loading-skeletons';
import { PageHeader } from '@/components/page-header';
import { Pagination } from '@/components/pagination';
import { StatusBadge } from '@/components/status-badge';
import { Badge } from '@/components/ui/badge';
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
import { cn } from '@/lib/utils';
import { dashboard } from '@/routes';
import type { PaginatedResponse } from '@/types';

type OutletRecord = {
    id: number;
    name: string;
    code: string;
    phone: string;
    address: string;
    city: string;
    state: string;
    postal_code: string;
    is_primary: boolean;
    is_active: boolean;
    created_at: string | null;
};

type Props = {
    outlets: PaginatedResponse<OutletRecord>;
    filters: {
        search: string;
        status: 'all' | 'active' | 'inactive';
    };
    summary: {
        total: number;
        active: number;
        inactive: number;
    };
    canManage: boolean;
    businessName: string;
};

type OutletFormData = {
    name: string;
    code: string;
    phone: string;
    address: string;
    city: string;
    state: string;
    postal_code: string;
    is_active: boolean;
    is_primary: boolean;
};

const emptyForm: OutletFormData = {
    name: '',
    code: '',
    phone: '',
    address: '',
    city: '',
    state: '',
    postal_code: '',
    is_active: true,
    is_primary: false,
};

export default function OutletsIndex({
    outlets,
    filters,
    summary,
    canManage,
    businessName,
}: Props) {
    const [searchValue, setSearchValue] = useState(filters.search);
    const [isLoading, setIsLoading] = useState(false);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingOutlet, setEditingOutlet] = useState<OutletRecord | null>(
        null,
    );
    const [deleteTarget, setDeleteTarget] = useState<OutletRecord | null>(null);
    const [deleting, setDeleting] = useState(false);

    const form = useForm<OutletFormData>(emptyForm);

    const applyFilters = (next: { search?: string; status?: string }) => {
        const search = (next.search ?? searchValue).trim();
        const status = next.status ?? filters.status;

        router.get(
            outletsIndex.url(),
            {
                ...(search ? { search } : {}),
                ...(status !== 'all' ? { status } : {}),
            },
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
                only: ['outlets', 'filters', 'summary'],
                onStart: () => setIsLoading(true),
                onFinish: () => setIsLoading(false),
            },
        );
    };

    const handleSearchSubmit = (event: FormEvent) => {
        event.preventDefault();
        applyFilters({ search: searchValue });
    };

    const openCreateModal = () => {
        setEditingOutlet(null);
        form.clearErrors();
        form.setData(emptyForm);
        setDialogOpen(true);
    };

    const openEditModal = (outlet: OutletRecord) => {
        setEditingOutlet(outlet);
        form.clearErrors();
        form.setData({
            name: outlet.name,
            code: outlet.code,
            phone: outlet.phone,
            address: outlet.address,
            city: outlet.city,
            state: outlet.state,
            postal_code: outlet.postal_code,
            is_active: outlet.is_active,
            is_primary: outlet.is_primary,
        });
        setDialogOpen(true);
    };

    const handleSave = (event: FormEvent) => {
        event.preventDefault();

        if (editingOutlet) {
            form.patch(updateOutlet.url({ outlet: editingOutlet.id }), {
                preserveScroll: true,
                onSuccess: () => setDialogOpen(false),
            });
            return;
        }

        form.post(storeOutlet.url(), {
            preserveScroll: true,
            onSuccess: () => setDialogOpen(false),
        });
    };

    const handleSetPrimary = (outlet: OutletRecord) => {
        router.patch(
            setPrimary.url({ outlet: outlet.id }),
            {},
            { preserveScroll: true },
        );
    };

    const handleDelete = () => {
        if (!deleteTarget) {
            return;
        }

        setDeleting(true);
        router.delete(destroyOutlet.url({ outlet: deleteTarget.id }), {
            preserveScroll: true,
            onFinish: () => {
                setDeleting(false);
                setDeleteTarget(null);
            },
        });
    };

    const statusTabs: {
        value: 'all' | 'active' | 'inactive';
        label: string;
        count: number;
    }[] = [
        { value: 'all', label: 'Semua', count: summary.total },
        { value: 'active', label: 'Aktif', count: summary.active },
        { value: 'inactive', label: 'Nonaktif', count: summary.inactive },
    ];

    const hasActiveFilter = filters.search !== '' || filters.status !== 'all';

    return (
        <>
            <Head title="Outlet" />
            <div className="flex flex-1 flex-col gap-6 px-4 py-6 md:px-6">
                <PageHeader
                    title="Outlet"
                    description={`Kelola lokasi toko dan kode cabang untuk ${businessName}.`}
                    actions={
                        canManage ? (
                            <Button
                                size="sm"
                                onClick={openCreateModal}
                                data-test="create-outlet-button"
                            >
                                <Plus className="size-4" />
                                Tambah outlet
                            </Button>
                        ) : undefined
                    }
                />

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div
                        className="flex flex-wrap items-center gap-1 rounded-lg border border-border bg-card p-1"
                        role="tablist"
                        aria-label="Filter outlet berdasarkan status"
                    >
                        {statusTabs.map((tab) => (
                            <button
                                key={tab.value}
                                type="button"
                                role="tab"
                                aria-selected={filters.status === tab.value}
                                onClick={() =>
                                    applyFilters({ status: tab.value })
                                }
                                className={cn(
                                    'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                                    filters.status === tab.value
                                        ? 'bg-primary text-primary-foreground'
                                        : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                                )}
                            >
                                {tab.label}
                                <span
                                    className={cn(
                                        'tabular-nums',
                                        filters.status === tab.value
                                            ? 'text-primary-foreground/80'
                                            : 'text-muted-foreground/70',
                                    )}
                                >
                                    {tab.count}
                                </span>
                            </button>
                        ))}
                    </div>

                    <form
                        onSubmit={handleSearchSubmit}
                        className="flex w-full items-center gap-2 sm:w-auto"
                    >
                        <div className="relative flex-1 sm:w-64">
                            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                value={searchValue}
                                onChange={(event) =>
                                    setSearchValue(event.target.value)
                                }
                                placeholder="Cari nama, kode, kota..."
                                className="h-9 pl-8 text-sm"
                                aria-label="Cari outlet"
                            />
                        </div>
                        <Button type="submit" variant="outline" size="sm">
                            Cari
                        </Button>
                    </form>
                </div>

                <div className="overflow-hidden rounded-lg border border-border bg-card">
                    {isLoading ? (
                        <TableRowsSkeleton rows={5} columns={5} />
                    ) : outlets.data.length === 0 ? (
                        <EmptyState
                            icon={Store}
                            title={
                                hasActiveFilter
                                    ? 'Outlet tidak ditemukan'
                                    : 'Belum ada outlet'
                            }
                            description={
                                hasActiveFilter
                                    ? 'Coba hapus kata kunci pencarian atau ubah filter status.'
                                    : 'Tambahkan lokasi toko pertama Anda untuk mulai mengelola operasional.'
                            }
                            className="rounded-none border-0"
                            action={
                                hasActiveFilter ? (
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => {
                                            setSearchValue('');
                                            applyFilters({
                                                search: '',
                                                status: 'all',
                                            });
                                        }}
                                    >
                                        Hapus filter
                                    </Button>
                                ) : canManage ? (
                                    <Button size="sm" onClick={openCreateModal}>
                                        <Plus className="size-4" />
                                        Tambah outlet
                                    </Button>
                                ) : undefined
                            }
                        />
                    ) : (
                        <>
                            <Table>
                                <TableHeader>
                                    <TableRow className="hover:bg-transparent">
                                        <TableHead>Outlet</TableHead>
                                        <TableHead>Kode</TableHead>
                                        <TableHead className="hidden md:table-cell">
                                            Lokasi
                                        </TableHead>
                                        <TableHead className="hidden sm:table-cell">
                                            Telepon
                                        </TableHead>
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
                                    {outlets.data.map((outlet) => (
                                        <TableRow key={outlet.id}>
                                            <TableCell>
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="font-medium text-foreground">
                                                        {outlet.name}
                                                    </span>
                                                    {outlet.is_primary && (
                                                        <Badge
                                                            variant="secondary"
                                                            className="px-1.5 py-0 text-[10px]"
                                                        >
                                                            Utama
                                                        </Badge>
                                                    )}
                                                </div>
                                                {outlet.city && (
                                                    <p className="text-xs text-muted-foreground md:hidden">
                                                        {outlet.city}
                                                    </p>
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                <span className="font-mono text-xs text-muted-foreground">
                                                    {outlet.code}
                                                </span>
                                            </TableCell>
                                            <TableCell className="hidden text-sm text-muted-foreground md:table-cell">
                                                {outlet.city ||
                                                    outlet.address || (
                                                        <span>—</span>
                                                    )}
                                            </TableCell>
                                            <TableCell className="hidden text-sm text-muted-foreground tabular-nums sm:table-cell">
                                                {outlet.phone || <span>—</span>}
                                            </TableCell>
                                            <TableCell>
                                                <StatusBadge
                                                    active={outlet.is_active}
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
                                                                aria-label={`Aksi untuk ${outlet.name}`}
                                                            >
                                                                <MoreHorizontal className="size-4" />
                                                            </Button>
                                                        </DropdownMenuTrigger>
                                                        <DropdownMenuContent align="end">
                                                            <DropdownMenuItem
                                                                onClick={() =>
                                                                    openEditModal(
                                                                        outlet,
                                                                    )
                                                                }
                                                            >
                                                                <Pencil className="size-3.5" />
                                                                Ubah outlet
                                                            </DropdownMenuItem>
                                                            {!outlet.is_primary && (
                                                                <DropdownMenuItem
                                                                    onClick={() =>
                                                                        handleSetPrimary(
                                                                            outlet,
                                                                        )
                                                                    }
                                                                >
                                                                    <Star className="size-3.5" />
                                                                    Jadikan
                                                                    utama
                                                                </DropdownMenuItem>
                                                            )}
                                                            <DropdownMenuSeparator />
                                                            <DropdownMenuItem
                                                                variant="destructive"
                                                                onClick={() =>
                                                                    setDeleteTarget(
                                                                        outlet,
                                                                    )
                                                                }
                                                                disabled={
                                                                    outlet.is_primary ||
                                                                    summary.total <=
                                                                        1
                                                                }
                                                            >
                                                                <Trash2 className="size-3.5" />
                                                                Hapus outlet
                                                            </DropdownMenuItem>
                                                        </DropdownMenuContent>
                                                    </DropdownMenu>
                                                </TableCell>
                                            )}
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                            <Pagination data={outlets} />
                        </>
                    )}
                </div>
            </div>

            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>
                            {editingOutlet ? 'Ubah outlet' : 'Tambah outlet'}
                        </DialogTitle>
                        <DialogDescription>
                            {editingOutlet
                                ? 'Perbarui detail lokasi dan status aktif outlet ini.'
                                : 'Buat lokasi toko atau cabang baru di bawah bisnis aktif Anda.'}
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleSave} className="space-y-4">
                        <div className="grid gap-4 sm:grid-cols-3">
                            <div className="grid gap-2 sm:col-span-2">
                                <Label htmlFor="modal-outlet-name">
                                    Nama outlet
                                </Label>
                                <Input
                                    id="modal-outlet-name"
                                    value={form.data.name}
                                    onChange={(event) =>
                                        form.setData('name', event.target.value)
                                    }
                                    placeholder="cth. Cabang Kemang"
                                    required
                                />
                                <InputError message={form.errors.name} />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="modal-outlet-code">Kode</Label>
                                <Input
                                    id="modal-outlet-code"
                                    value={form.data.code}
                                    onChange={(event) =>
                                        form.setData(
                                            'code',
                                            event.target.value.toUpperCase(),
                                        )
                                    }
                                    placeholder="KMG-01"
                                    maxLength={32}
                                    className="font-mono uppercase"
                                    required
                                />
                                <InputError message={form.errors.code} />
                            </div>
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="modal-outlet-phone">Telepon</Label>
                            <Input
                                id="modal-outlet-phone"
                                value={form.data.phone}
                                onChange={(event) =>
                                    form.setData('phone', event.target.value)
                                }
                                placeholder="+62 21 5550 1002"
                            />
                            <InputError message={form.errors.phone} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="modal-outlet-address">Alamat</Label>
                            <Textarea
                                id="modal-outlet-address"
                                value={form.data.address}
                                onChange={(event) =>
                                    form.setData('address', event.target.value)
                                }
                                rows={2}
                            />
                            <InputError message={form.errors.address} />
                        </div>

                        <div className="grid gap-3 sm:grid-cols-3">
                            <div className="grid gap-2">
                                <Label htmlFor="modal-outlet-city">Kota</Label>
                                <Input
                                    id="modal-outlet-city"
                                    value={form.data.city}
                                    onChange={(event) =>
                                        form.setData('city', event.target.value)
                                    }
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="modal-outlet-state">
                                    Provinsi
                                </Label>
                                <Input
                                    id="modal-outlet-state"
                                    value={form.data.state}
                                    onChange={(event) =>
                                        form.setData(
                                            'state',
                                            event.target.value,
                                        )
                                    }
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="modal-outlet-postal">
                                    Kode pos
                                </Label>
                                <Input
                                    id="modal-outlet-postal"
                                    value={form.data.postal_code}
                                    onChange={(event) =>
                                        form.setData(
                                            'postal_code',
                                            event.target.value,
                                        )
                                    }
                                />
                            </div>
                        </div>

                        <div className="flex flex-col gap-3 rounded-lg border border-border bg-muted/30 p-3">
                            <div className="flex items-center gap-2.5">
                                <Checkbox
                                    id="modal-outlet-active"
                                    checked={form.data.is_active}
                                    disabled={
                                        Boolean(editingOutlet?.is_primary) ||
                                        (!editingOutlet && form.data.is_primary)
                                    }
                                    onCheckedChange={(checked) =>
                                        form.setData(
                                            'is_active',
                                            checked === true,
                                        )
                                    }
                                />
                                <Label
                                    htmlFor="modal-outlet-active"
                                    className="cursor-pointer font-normal"
                                >
                                    Outlet aktif
                                </Label>
                            </div>
                            {!editingOutlet && (
                                <div className="flex items-center gap-2.5">
                                    <Checkbox
                                        id="modal-outlet-primary"
                                        checked={form.data.is_primary}
                                        onCheckedChange={(checked) => {
                                            const isPrimary = checked === true;
                                            form.setData(
                                                'is_primary',
                                                isPrimary,
                                            );
                                            if (isPrimary) {
                                                form.setData('is_active', true);
                                            }
                                        }}
                                    />
                                    <Label
                                        htmlFor="modal-outlet-primary"
                                        className="cursor-pointer font-normal"
                                    >
                                        Jadikan sebagai outlet utama
                                    </Label>
                                </div>
                            )}
                            <InputError message={form.errors.is_active} />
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
                                {editingOutlet
                                    ? 'Simpan perubahan'
                                    : 'Buat outlet'}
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
                title="Hapus outlet"
                description={
                    deleteTarget
                        ? `Hapus "${deleteTarget.name}" (${deleteTarget.code}) dari ${businessName}? Tindakan ini akan dicatat di log audit.`
                        : ''
                }
                confirmLabel="Hapus outlet"
                variant="destructive"
                processing={deleting}
                onConfirm={handleDelete}
            />
        </>
    );
}

OutletsIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Outlet', href: outletsIndex.url() },
    ],
};
