import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, History, Search } from 'lucide-react';
import { useState } from 'react';
import {
    index as inventoryIndex,
    movements as movementsIndex,
} from '@/actions/App/Http/Controllers/InventoryController';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { Pagination } from '@/components/pagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { dashboard } from '@/routes';
import type { PaginatedResponse } from '@/types';

type MovementRow = {
    id: number;
    outlet_name: string;
    outlet_code: string;
    product_name: string;
    variant_name: string | null;
    sku: string;
    unit: string;
    user_name: string;
    type: string;
    type_label: string;
    quantity_change: number;
    quantity_before: number;
    quantity_after: number;
    reference_code: string | null;
    reason: string | null;
    notes: string | null;
    created_at: string | null;
};

type Props = {
    movements: PaginatedResponse<MovementRow>;
    outlets: { id: number; name: string; code: string }[];
    movementTypes: { value: string; label: string }[];
    filters: {
        outlet_id: string;
        type: string;
        search: string;
    };
};

export default function InventoryMovements({
    movements,
    outlets,
    movementTypes,
    filters,
}: Props) {
    const [searchValue, setSearchValue] = useState(filters.search);

    const applyFilters = (next: {
        outlet_id?: string;
        type?: string;
        search?: string;
    }) => {
        const outletId = next.outlet_id ?? filters.outlet_id;
        const type = next.type ?? filters.type;
        const search = (next.search ?? searchValue).trim();

        router.get(
            movementsIndex.url(),
            {
                ...(outletId !== 'all' ? { outlet_id: outletId } : {}),
                ...(type !== 'all' ? { type } : {}),
                ...(search ? { search } : {}),
            },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    return (
        <>
            <Head title="Stock movements" />
            <div className="flex flex-1 flex-col gap-6 px-4 py-6 md:px-6">
                <PageHeader
                    title="Stock movement history"
                    description="Immutable audit ledger of every stock-in, sale deduction, adjustment, and opname."
                    actions={
                        <Button variant="outline" size="sm" asChild>
                            <Link href={inventoryIndex.url()}>
                                <ArrowLeft className="size-3.5" />
                                Back to inventory
                            </Link>
                        </Button>
                    }
                />

                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap items-center gap-2">
                        <Select
                            value={filters.outlet_id}
                            onValueChange={(value) =>
                                applyFilters({ outlet_id: value })
                            }
                        >
                            <SelectTrigger className="h-9 w-44 bg-card">
                                <SelectValue placeholder="All outlets" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All outlets</SelectItem>
                                {outlets.map((outlet) => (
                                    <SelectItem
                                        key={outlet.id}
                                        value={String(outlet.id)}
                                    >
                                        {outlet.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        <Select
                            value={filters.type}
                            onValueChange={(value) =>
                                applyFilters({ type: value })
                            }
                        >
                            <SelectTrigger className="h-9 w-44 bg-card">
                                <SelectValue placeholder="All types" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All types</SelectItem>
                                {movementTypes.map((type) => (
                                    <SelectItem
                                        key={type.value}
                                        value={type.value}
                                    >
                                        {type.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <form
                        onSubmit={(event) => {
                            event.preventDefault();
                            applyFilters({ search: searchValue });
                        }}
                        className="flex items-center gap-2"
                    >
                        <div className="relative flex-1 sm:w-60">
                            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                value={searchValue}
                                onChange={(event) =>
                                    setSearchValue(event.target.value)
                                }
                                placeholder="Search SKU, ref, reason..."
                                className="h-9 pl-8 text-sm"
                            />
                        </div>
                        <Button type="submit" variant="outline" size="sm">
                            Search
                        </Button>
                    </form>
                </div>

                <div className="overflow-hidden rounded-lg border border-border bg-card">
                    {movements.data.length === 0 ? (
                        <EmptyState
                            icon={History}
                            title="No stock movements recorded"
                            description="Every stock change automatically appends a permanent entry here."
                            className="rounded-none border-0"
                        />
                    ) : (
                        <>
                            <Table>
                                <TableHeader>
                                    <TableRow className="hover:bg-transparent">
                                        <TableHead>Item</TableHead>
                                        <TableHead className="hidden md:table-cell">
                                            Outlet
                                        </TableHead>
                                        <TableHead>Type</TableHead>
                                        <TableHead className="text-right">
                                            Change
                                        </TableHead>
                                        <TableHead className="hidden text-right sm:table-cell">
                                            Balance
                                        </TableHead>
                                        <TableHead className="hidden lg:table-cell">
                                            Reason / Ref
                                        </TableHead>
                                        <TableHead className="hidden md:table-cell">
                                            When / By
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {movements.data.map((movement) => (
                                        <TableRow key={movement.id}>
                                            <TableCell>
                                                <p className="font-medium text-foreground">
                                                    {movement.product_name}
                                                    {movement.variant_name && (
                                                        <span className="ml-1 text-xs font-normal text-muted-foreground">
                                                            (
                                                            {
                                                                movement.variant_name
                                                            }
                                                            )
                                                        </span>
                                                    )}
                                                </p>
                                                <p className="font-mono text-xs text-muted-foreground">
                                                    {movement.sku}
                                                </p>
                                            </TableCell>
                                            <TableCell className="hidden text-sm text-muted-foreground md:table-cell">
                                                {movement.outlet_name}
                                            </TableCell>
                                            <TableCell>
                                                <Badge
                                                    variant="outline"
                                                    className="rounded-full text-[11px]"
                                                >
                                                    {movement.type_label}
                                                </Badge>
                                            </TableCell>
                                            <TableCell
                                                className={cn(
                                                    'text-right font-mono text-sm font-semibold tabular-nums',
                                                    movement.quantity_change > 0
                                                        ? 'text-emerald-700 dark:text-emerald-400'
                                                        : 'text-destructive-foreground',
                                                )}
                                            >
                                                {movement.quantity_change > 0
                                                    ? `+${movement.quantity_change}`
                                                    : movement.quantity_change}
                                            </TableCell>
                                            <TableCell className="hidden text-right text-xs text-muted-foreground tabular-nums sm:table-cell">
                                                {movement.quantity_before} →{' '}
                                                <span className="font-medium text-foreground">
                                                    {movement.quantity_after}
                                                </span>
                                            </TableCell>
                                            <TableCell className="hidden max-w-xs truncate text-xs text-muted-foreground lg:table-cell">
                                                {movement.reference_code && (
                                                    <span className="mr-1.5 font-mono text-foreground">
                                                        {
                                                            movement.reference_code
                                                        }
                                                    </span>
                                                )}
                                                {movement.reason || '—'}
                                            </TableCell>
                                            <TableCell className="hidden text-xs text-muted-foreground md:table-cell">
                                                <p>{movement.user_name}</p>
                                                <p className="tabular-nums">
                                                    {movement.created_at
                                                        ? new Date(
                                                              movement.created_at,
                                                          ).toLocaleString()
                                                        : '—'}
                                                </p>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                            <Pagination data={movements} />
                        </>
                    )}
                </div>
            </div>
        </>
    );
}

InventoryMovements.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Inventory', href: inventoryIndex.url() },
        { title: 'Movements', href: movementsIndex.url() },
    ],
};
