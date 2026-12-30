import { Head, router, useForm } from '@inertiajs/react';
import {
    MoreHorizontal,
    Pencil,
    Plus,
    Search,
    Trash2,
    UserRound,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
    destroy as destroyCustomer,
    index as customersIndex,
    store as storeCustomer,
    update as updateCustomer,
} from '@/actions/App/Http/Controllers/CustomerController';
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

type CustomerRecord = {
    id: number;
    name: string;
    email: string;
    phone: string;
    address: string;
    notes: string;
    is_active: boolean;
    sales_count: number;
};

type Props = {
    customers: PaginatedResponse<CustomerRecord>;
    filters: { search: string };
    canManage: boolean;
    businessName: string;
};

export default function CustomersIndex({
    customers,
    filters,
    canManage,
    businessName,
}: Props) {
    const [searchValue, setSearchValue] = useState(filters.search);
    const [isLoading, setIsLoading] = useState(false);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editing, setEditing] = useState<CustomerRecord | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<CustomerRecord | null>(
        null,
    );
    const [deleting, setDeleting] = useState(false);

    const form = useForm({
        name: '',
        email: '',
        phone: '',
        address: '',
        notes: '',
        is_active: true,
    });

    const applySearch = (search: string) => {
        router.get(
            customersIndex.url(),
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
        form.setData({
            name: '',
            email: '',
            phone: '',
            address: '',
            notes: '',
            is_active: true,
        });
        setDialogOpen(true);
    };

    const openEdit = (customer: CustomerRecord) => {
        setEditing(customer);
        form.clearErrors();
        form.setData({
            name: customer.name,
            email: customer.email,
            phone: customer.phone,
            address: customer.address,
            notes: customer.notes,
            is_active: customer.is_active,
        });
        setDialogOpen(true);
    };

    const handleSubmit = (event: FormEvent) => {
        event.preventDefault();
        if (editing) {
            form.patch(updateCustomer.url({ customer: editing.id }), {
                preserveScroll: true,
                onSuccess: () => setDialogOpen(false),
            });
            return;
        }
        form.post(storeCustomer.url(), {
            preserveScroll: true,
            onSuccess: () => setDialogOpen(false),
        });
    };

    const handleDelete = () => {
        if (!deleteTarget) {
            return;
        }
        setDeleting(true);
        router.delete(destroyCustomer.url({ customer: deleteTarget.id }), {
            preserveScroll: true,
            onFinish: () => {
                setDeleting(false);
                setDeleteTarget(null);
            },
        });
    };

    return (
        <>
            <Head title="Customers" />
            <div className="flex flex-1 flex-col gap-6 px-4 py-6 md:px-6">
                <PageHeader
                    title="Customers"
                    description={`Maintain customer profiles for faster checkout in ${businessName}.`}
                    actions={
                        canManage ? (
                            <Button size="sm" onClick={openCreate}>
                                <Plus className="size-4" />
                                Add customer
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
                            placeholder="Search name, phone, email..."
                            className="h-9 pl-8 text-sm"
                        />
                    </div>
                    <Button type="submit" variant="outline" size="sm">
                        Search
                    </Button>
                </form>

                <div className="overflow-hidden rounded-lg border border-border bg-card">
                    {isLoading ? (
                        <TableRowsSkeleton rows={5} columns={5} />
                    ) : customers.data.length === 0 ? (
                        <EmptyState
                            icon={UserRound}
                            title={
                                filters.search
                                    ? 'No matching customers'
                                    : 'No customers yet'
                            }
                            description="Save regular buyers here or create them on the fly during POS checkout."
                            className="rounded-none border-0"
                            action={
                                canManage ? (
                                    <Button size="sm" onClick={openCreate}>
                                        <Plus className="size-4" />
                                        Add customer
                                    </Button>
                                ) : undefined
                            }
                        />
                    ) : (
                        <>
                            <Table>
                                <TableHeader>
                                    <TableRow className="hover:bg-transparent">
                                        <TableHead>Customer</TableHead>
                                        <TableHead className="hidden sm:table-cell">
                                            Phone
                                        </TableHead>
                                        <TableHead className="hidden md:table-cell">
                                            Sales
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
                                    {customers.data.map((customer) => (
                                        <TableRow key={customer.id}>
                                            <TableCell>
                                                <p className="font-medium text-foreground">
                                                    {customer.name}
                                                </p>
                                                <p className="text-xs text-muted-foreground">
                                                    {customer.email || '—'}
                                                </p>
                                            </TableCell>
                                            <TableCell className="hidden text-sm text-muted-foreground tabular-nums sm:table-cell">
                                                {customer.phone || '—'}
                                            </TableCell>
                                            <TableCell className="hidden text-sm text-muted-foreground tabular-nums md:table-cell">
                                                {customer.sales_count}
                                            </TableCell>
                                            <TableCell>
                                                <StatusBadge
                                                    active={customer.is_active}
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
                                                                        customer,
                                                                    )
                                                                }
                                                            >
                                                                <Pencil className="size-3.5" />
                                                                Edit customer
                                                            </DropdownMenuItem>
                                                            <DropdownMenuSeparator />
                                                            <DropdownMenuItem
                                                                variant="destructive"
                                                                onClick={() =>
                                                                    setDeleteTarget(
                                                                        customer,
                                                                    )
                                                                }
                                                            >
                                                                <Trash2 className="size-3.5" />
                                                                Delete
                                                            </DropdownMenuItem>
                                                        </DropdownMenuContent>
                                                    </DropdownMenu>
                                                </TableCell>
                                            )}
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                            <Pagination data={customers} />
                        </>
                    )}
                </div>
            </div>

            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>
                            {editing ? 'Edit customer' : 'Add customer'}
                        </DialogTitle>
                        <DialogDescription>
                            Attach customers to POS transactions for history and
                            receipts.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="grid gap-2">
                            <Label htmlFor="cust-name">Full name</Label>
                            <Input
                                id="cust-name"
                                value={form.data.name}
                                onChange={(event) =>
                                    form.setData('name', event.target.value)
                                }
                                required
                            />
                            <InputError message={form.errors.name} />
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="cust-phone">Phone</Label>
                                <Input
                                    id="cust-phone"
                                    value={form.data.phone}
                                    onChange={(event) =>
                                        form.setData(
                                            'phone',
                                            event.target.value,
                                        )
                                    }
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="cust-email">Email</Label>
                                <Input
                                    id="cust-email"
                                    type="email"
                                    value={form.data.email}
                                    onChange={(event) =>
                                        form.setData(
                                            'email',
                                            event.target.value,
                                        )
                                    }
                                />
                                <InputError message={form.errors.email} />
                            </div>
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="cust-address">Address</Label>
                            <Textarea
                                id="cust-address"
                                value={form.data.address}
                                onChange={(event) =>
                                    form.setData('address', event.target.value)
                                }
                                rows={2}
                            />
                        </div>
                        <div className="flex items-center gap-2.5">
                            <Checkbox
                                id="cust-active"
                                checked={form.data.is_active}
                                onCheckedChange={(checked) =>
                                    form.setData('is_active', checked === true)
                                }
                            />
                            <Label
                                htmlFor="cust-active"
                                className="cursor-pointer font-normal"
                            >
                                Active customer
                            </Label>
                        </div>
                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setDialogOpen(false)}
                            >
                                Cancel
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                {form.processing && <Spinner />}
                                {editing ? 'Save changes' : 'Add customer'}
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
                title="Delete customer"
                description={
                    deleteTarget
                        ? `Remove "${deleteTarget.name}"? Past receipts keep the customer name snapshot.`
                        : ''
                }
                confirmLabel="Delete customer"
                variant="destructive"
                processing={deleting}
                onConfirm={handleDelete}
            />
        </>
    );
}

CustomersIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Customers', href: customersIndex.url() },
    ],
};
