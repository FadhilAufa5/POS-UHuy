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
        { value: 'all', label: 'All', count: summary.total },
        { value: 'active', label: 'Active', count: summary.active },
        { value: 'inactive', label: 'Inactive', count: summary.inactive },
    ];

    const hasActiveFilter = filters.search !== '' || filters.status !== 'all';

    return (
        <>
            <Head title="Outlets" />
            <div className="flex flex-1 flex-col gap-6 px-4 py-6 md:px-6">
                <PageHeader
                    title="Outlets"
                    description={`Manage store locations and branch codes for ${businessName}.`}
                    actions={
                        canManage ? (
                            <Button
                                size="sm"
                                onClick={openCreateModal}
                                data-test="create-outlet-button"
                            >
                                <Plus className="size-4" />
                                Add outlet
                            </Button>
                        ) : undefined
                    }
                />

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div
                        className="flex flex-wrap items-center gap-1 rounded-lg border border-border bg-card p-1"
                        role="tablist"
                        aria-label="Filter outlets by status"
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
                                placeholder="Search name, code, city..."
                                className="h-9 pl-8 text-sm"
                                aria-label="Search outlets"
                            />
                        </div>
                        <Button type="submit" variant="outline" size="sm">
                            Search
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
                                    ? 'No matching outlets'
                                    : 'No outlets yet'
                            }
                            description={
                                hasActiveFilter
                                    ? 'Try clearing your search query or switching the status filter.'
                                    : 'Add your first store location to start managing operations.'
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
                                        Clear filters
                                    </Button>
                                ) : canManage ? (
                                    <Button size="sm" onClick={openCreateModal}>
                                        <Plus className="size-4" />
                                        Add outlet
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
                                        <TableHead>Code</TableHead>
                                        <TableHead className="hidden md:table-cell">
                                            Location
                                        </TableHead>
                                        <TableHead className="hidden sm:table-cell">
                                            Phone
                                        </TableHead>
                                        <TableHead>Status</TableHead>
                                        {canManage && (
                                            <TableHead className="w-12 text-right">
                                                <span className="sr-only">
                                                    Actions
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
                                                            Primary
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
                                                                aria-label={`Actions for ${outlet.name}`}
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
                                                                Edit outlet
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
                                                                    Set as
                                                                    primary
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
                                                                Delete outlet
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
                            {editingOutlet ? 'Edit outlet' : 'Add outlet'}
                        </DialogTitle>
                        <DialogDescription>
                            {editingOutlet
                                ? 'Update location details and active status for this outlet.'
                                : 'Create a new store or branch location under your active business.'}
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleSave} className="space-y-4">
                        <div className="grid gap-4 sm:grid-cols-3">
                            <div className="grid gap-2 sm:col-span-2">
                                <Label htmlFor="modal-outlet-name">
                                    Outlet name
                                </Label>
                                <Input
                                    id="modal-outlet-name"
                                    value={form.data.name}
                                    onChange={(event) =>
                                        form.setData('name', event.target.value)
                                    }
                                    placeholder="e.g. Kemang Branch"
                                    required
                                />
                                <InputError message={form.errors.name} />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="modal-outlet-code">Code</Label>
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
                            <Label htmlFor="modal-outlet-phone">Phone</Label>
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
                            <Label htmlFor="modal-outlet-address">
                                Address
                            </Label>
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
                                <Label htmlFor="modal-outlet-city">City</Label>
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
                                    State / Province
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
                                    Postal code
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
                                    Active outlet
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
                                        Set as primary outlet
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
                                Cancel
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                {form.processing && <Spinner />}
                                {editingOutlet
                                    ? 'Save changes'
                                    : 'Create outlet'}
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
                title="Delete outlet"
                description={
                    deleteTarget
                        ? `Remove "${deleteTarget.name}" (${deleteTarget.code}) from ${businessName}? This action can be audited later.`
                        : ''
                }
                confirmLabel="Delete outlet"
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
        { title: 'Outlets', href: outletsIndex.url() },
    ],
};
