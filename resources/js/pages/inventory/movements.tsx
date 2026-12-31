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
            <Head title="Riwayat pergerakan stok" />
            <div className="flex flex-1 flex-col gap-6 px-4 py-6 md:px-6">
                <PageHeader
                    title="Riwayat pergerakan stok"
                    description="Buku catatan permanen untuk setiap stok masuk, penjualan, penyesuaian, dan opname."
                    actions={
                        <Button variant="outline" size="sm" asChild>
                            <Link href={inventoryIndex.url()}>
                                <ArrowLeft className="size-3.5" />
                                Kembali ke inventori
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
                                <SelectValue placeholder="Semua outlet" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">
                                    Semua outlet
                                </SelectItem>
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
                                <SelectValue placeholder="Semua jenis" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">Semua jenis</SelectItem>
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
                                placeholder="Cari SKU, ref, alasan..."
                                className="h-9 pl-8 text-sm"
                            />
                        </div>
                        <Button type="submit" variant="outline" size="sm">
                            Cari
                        </Button>
                    </form>
                </div>

                <div className="overflow-hidden rounded-lg border border-border bg-card">
                    {movements.data.length === 0 ? (
                        <EmptyState
                            icon={History}
                            title="Belum ada pergerakan stok"
                            description="Setiap perubahan stok akan otomatis dicatat permanen di sini."
                            className="rounded-none border-0"
                        />
                    ) : (
                        <>
                            <Table>
                                <TableHeader>
                                    <TableRow className="hover:bg-transparent">
                                        <TableHead>Barang</TableHead>
                                        <TableHead className="hidden md:table-cell">
                                            Outlet
                                        </TableHead>
                                        <TableHead>Jenis</TableHead>
                                        <TableHead className="text-right">
                                            Perubahan
                                        </TableHead>
                                        <TableHead className="hidden text-right sm:table-cell">
                                            Saldo
                                        </TableHead>
                                        <TableHead className="hidden lg:table-cell">
                                            Alasan / Ref
                                        </TableHead>
                                        <TableHead className="hidden md:table-cell">
                                            Waktu / Oleh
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
                                                          ).toLocaleString(
                                                              'id-ID',
                                                          )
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
        { title: 'Inventori', href: inventoryIndex.url() },
        { title: 'Riwayat stok', href: movementsIndex.url() },
    ],
};
