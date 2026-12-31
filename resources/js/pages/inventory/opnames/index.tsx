import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, ClipboardCheck, Plus } from 'lucide-react';
import { index as inventoryIndex } from '@/actions/App/Http/Controllers/InventoryController';
import {
    create as createOpname,
    index as opnamesIndex,
    show as showOpname,
} from '@/actions/App/Http/Controllers/StockOpnameController';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { Pagination } from '@/components/pagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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

type OpnameRow = {
    id: number;
    code: string;
    outlet_name: string;
    outlet_code: string;
    status: 'draft' | 'completed' | 'cancelled';
    status_label: string;
    items_count: number;
    notes: string | null;
    creator_name: string;
    completer_name: string | null;
    completed_at: string | null;
    created_at: string | null;
};

const statusStyles: Record<OpnameRow['status'], string> = {
    draft: 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
    completed:
        'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300',
    cancelled: 'border-border bg-muted/60 text-muted-foreground',
};

export default function StockOpnamesIndex({
    opnames,
    canManage,
}: {
    opnames: PaginatedResponse<OpnameRow>;
    canManage: boolean;
}) {
    return (
        <>
            <Head title="Stok opname" />
            <div className="flex flex-1 flex-col gap-6 px-4 py-6 md:px-6">
                <PageHeader
                    title="Stok opname"
                    description="Lakukan penghitungan fisik stok dan sesuaikan selisihnya dengan pergerakan inventori yang tercatat."
                    actions={
                        <>
                            <Button variant="outline" size="sm" asChild>
                                <Link href={inventoryIndex.url()}>
                                    <ArrowLeft className="size-3.5" />
                                    Kembali ke inventori
                                </Link>
                            </Button>
                            {canManage && (
                                <Button size="sm" asChild>
                                    <Link href={createOpname.url()}>
                                        <Plus className="size-4" />
                                        Stok opname baru
                                    </Link>
                                </Button>
                            )}
                        </>
                    }
                />

                <div className="overflow-hidden rounded-lg border border-border bg-card">
                    {opnames.data.length === 0 ? (
                        <EmptyState
                            icon={ClipboardCheck}
                            title="Belum ada sesi stok opname"
                            description="Mulai penghitungan fisik di outlet untuk mencocokkan selisih stok."
                            className="rounded-none border-0"
                            action={
                                canManage ? (
                                    <Button size="sm" asChild>
                                        <Link href={createOpname.url()}>
                                            <Plus className="size-4" />
                                            Stok opname baru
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
                                        <TableHead>Kode</TableHead>
                                        <TableHead>Outlet</TableHead>
                                        <TableHead>Barang</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead className="hidden md:table-cell">
                                            Dibuat oleh
                                        </TableHead>
                                        <TableHead className="text-right">
                                            <span className="sr-only">
                                                Lihat
                                            </span>
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {opnames.data.map((opname) => (
                                        <TableRow key={opname.id}>
                                            <TableCell className="font-mono text-xs font-medium text-foreground">
                                                {opname.code}
                                            </TableCell>
                                            <TableCell className="text-sm">
                                                {opname.outlet_name}
                                            </TableCell>
                                            <TableCell className="text-sm text-muted-foreground tabular-nums">
                                                {opname.items_count}
                                            </TableCell>
                                            <TableCell>
                                                <Badge
                                                    variant="outline"
                                                    className={cn(
                                                        'rounded-full text-[11px]',
                                                        statusStyles[
                                                            opname.status
                                                        ],
                                                    )}
                                                >
                                                    {opname.status_label}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="hidden text-xs text-muted-foreground md:table-cell">
                                                <p>{opname.creator_name}</p>
                                                <p className="tabular-nums">
                                                    {opname.created_at
                                                        ? new Date(
                                                              opname.created_at,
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
                                                        href={showOpname.url({
                                                            opname: opname.id,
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
                            <Pagination data={opnames} />
                        </>
                    )}
                </div>
            </div>
        </>
    );
}

StockOpnamesIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Inventori', href: inventoryIndex.url() },
        { title: 'Stok opname', href: opnamesIndex.url() },
    ],
};
