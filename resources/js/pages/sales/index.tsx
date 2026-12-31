import { Head, Link, router } from '@inertiajs/react';
import { Calculator, Receipt, Search } from 'lucide-react';
import { useState } from 'react';
import { index as posIndex } from '@/actions/App/Http/Controllers/PosController';
import {
    index as salesIndex,
    show as showSale,
} from '@/actions/App/Http/Controllers/SaleController';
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
import { formatCurrency } from '@/lib/currency';
import { dashboard } from '@/routes';
import type { PaginatedResponse } from '@/types';

type SaleRow = {
    id: number;
    invoice_number: string;
    outlet_name: string;
    customer_name: string;
    cashier_name: string;
    items_count: number;
    grand_total: number;
    payment_method: string;
    payment_method_label: string;
    status: string;
    sold_at: string | null;
};

type Props = {
    sales: PaginatedResponse<SaleRow>;
    outlets: { id: number; name: string; code: string }[];
    paymentMethods: { value: string; label: string }[];
    filters: {
        search: string;
        outlet_id: string;
        payment_method: string;
    };
    summary: {
        todayCount: number;
        todayRevenue: number;
        totalCount: number;
    };
    currency: string;
    canOperatePos: boolean;
};

export default function SalesIndex({
    sales,
    outlets,
    paymentMethods,
    filters,
    summary,
    currency,
    canOperatePos,
}: Props) {
    const [searchValue, setSearchValue] = useState(filters.search);

    const applyFilters = (next: {
        search?: string;
        outlet_id?: string;
        payment_method?: string;
    }) => {
        const search = (next.search ?? searchValue).trim();
        const outletId = next.outlet_id ?? filters.outlet_id;
        const paymentMethod = next.payment_method ?? filters.payment_method;

        router.get(
            salesIndex.url(),
            {
                ...(search ? { search } : {}),
                ...(outletId !== 'all' ? { outlet_id: outletId } : {}),
                ...(paymentMethod !== 'all'
                    ? { payment_method: paymentMethod }
                    : {}),
            },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    return (
        <>
            <Head title="Penjualan" />
            <div className="flex flex-1 flex-col gap-6 px-4 py-6 md:px-6">
                <PageHeader
                    title="Penjualan"
                    description="Tinjau transaksi selesai, detail pembayaran, dan struk cetak."
                    actions={
                        canOperatePos ? (
                            <Button size="sm" asChild>
                                <Link href={posIndex.url()}>
                                    <Calculator className="size-4" />
                                    Transaksi baru
                                </Link>
                            </Button>
                        ) : undefined
                    }
                />

                <section className="grid grid-cols-3 divide-x divide-border rounded-lg border border-border bg-card">
                    <div className="p-4">
                        <p className="text-xs text-muted-foreground">
                            Pendapatan hari ini
                        </p>
                        <p className="mt-0.5 text-lg font-semibold tabular-nums sm:text-xl">
                            {formatCurrency(summary.todayRevenue, currency)}
                        </p>
                    </div>
                    <div className="p-4">
                        <p className="text-xs text-muted-foreground">
                            Transaksi hari ini
                        </p>
                        <p className="mt-0.5 text-lg font-semibold tabular-nums sm:text-xl">
                            {summary.todayCount}
                        </p>
                    </div>
                    <div className="p-4">
                        <p className="text-xs text-muted-foreground">
                            Total tercatat
                        </p>
                        <p className="mt-0.5 text-lg font-semibold tabular-nums sm:text-xl">
                            {summary.totalCount}
                        </p>
                    </div>
                </section>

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
                            value={filters.payment_method}
                            onValueChange={(value) =>
                                applyFilters({ payment_method: value })
                            }
                        >
                            <SelectTrigger className="h-9 w-44 bg-card">
                                <SelectValue placeholder="Semua metode" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">
                                    Semua metode
                                </SelectItem>
                                {paymentMethods.map((method) => (
                                    <SelectItem
                                        key={method.value}
                                        value={method.value}
                                    >
                                        {method.label}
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
                                placeholder="No. struk, pelanggan, ref..."
                                className="h-9 pl-8 text-sm"
                            />
                        </div>
                        <Button type="submit" variant="outline" size="sm">
                            Cari
                        </Button>
                    </form>
                </div>

                <div className="overflow-hidden rounded-lg border border-border bg-card">
                    {sales.data.length === 0 ? (
                        <EmptyState
                            icon={Receipt}
                            title="Belum ada transaksi"
                            description="Selesaikan penjualan di halaman Kasir (POS) untuk melihat riwayat dan struk di sini."
                            className="rounded-none border-0"
                            action={
                                canOperatePos ? (
                                    <Button size="sm" asChild>
                                        <Link href={posIndex.url()}>
                                            Buka Kasir
                                        </Link>
                                    </Button>
                                ) : undefined
                            }
                        />
                    ) : (
                        <>
                            <Table>
                                <TableHeader>
                                    <TableRow className="hover:bg-transparent">
                                        <TableHead>No. Struk</TableHead>
                                        <TableHead className="hidden md:table-cell">
                                            Outlet
                                        </TableHead>
                                        <TableHead>Pelanggan</TableHead>
                                        <TableHead className="hidden sm:table-cell">
                                            Pembayaran
                                        </TableHead>
                                        <TableHead className="text-right">
                                            Total
                                        </TableHead>
                                        <TableHead className="hidden lg:table-cell">
                                            Tanggal / Kasir
                                        </TableHead>
                                        <TableHead className="text-right">
                                            <span className="sr-only">
                                                Struk
                                            </span>
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {sales.data.map((sale) => (
                                        <TableRow key={sale.id}>
                                            <TableCell className="font-mono text-xs font-medium text-foreground">
                                                {sale.invoice_number}
                                            </TableCell>
                                            <TableCell className="hidden text-sm text-muted-foreground md:table-cell">
                                                {sale.outlet_name}
                                            </TableCell>
                                            <TableCell className="text-sm">
                                                {sale.customer_name}
                                            </TableCell>
                                            <TableCell className="hidden sm:table-cell">
                                                <Badge
                                                    variant="outline"
                                                    className="rounded-full text-[11px]"
                                                >
                                                    {sale.payment_method_label}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="text-right font-semibold tabular-nums">
                                                {formatCurrency(
                                                    sale.grand_total,
                                                    currency,
                                                )}
                                            </TableCell>
                                            <TableCell className="hidden text-xs text-muted-foreground lg:table-cell">
                                                <p>{sale.cashier_name}</p>
                                                <p className="tabular-nums">
                                                    {sale.sold_at
                                                        ? new Date(
                                                              sale.sold_at,
                                                          ).toLocaleString(
                                                              'id-ID',
                                                          )
                                                        : '—'}
                                                </p>
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    asChild
                                                >
                                                    <Link
                                                        href={showSale.url({
                                                            sale: sale.id,
                                                        })}
                                                    >
                                                        Lihat
                                                    </Link>
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                            <Pagination data={sales} />
                        </>
                    )}
                </div>
            </div>
        </>
    );
}

SalesIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Penjualan', href: salesIndex.url() },
    ],
};
