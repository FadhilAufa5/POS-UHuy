import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, CheckCircle2, XCircle } from 'lucide-react';
import { useState } from 'react';
import { index as inventoryIndex } from '@/actions/App/Http/Controllers/InventoryController';
import {
    cancel as cancelOpname,
    complete as completeOpname,
    index as opnamesIndex,
} from '@/actions/App/Http/Controllers/StockOpnameController';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { PageHeader } from '@/components/page-header';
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

type OpnameDetail = {
    id: number;
    code: string;
    outlet_name: string;
    outlet_code: string;
    status: 'draft' | 'completed' | 'cancelled';
    status_label: string;
    notes: string | null;
    creator_name: string;
    completer_name: string | null;
    counted_at: string | null;
    completed_at: string | null;
    items: {
        id: number;
        product_name: string;
        variant_name: string | null;
        sku: string;
        unit: string;
        system_quantity: number;
        counted_quantity: number;
        difference: number;
        notes: string | null;
    }[];
};

export default function StockOpnameShow({
    opname,
    canManage,
}: {
    opname: OpnameDetail;
    canManage: boolean;
}) {
    const [confirmAction, setConfirmAction] = useState<
        'complete' | 'cancel' | null
    >(null);
    const [processing, setProcessing] = useState(false);

    const handleConfirm = () => {
        if (!confirmAction) {
            return;
        }
        setProcessing(true);
        const url =
            confirmAction === 'complete'
                ? completeOpname.url({ opname: opname.id })
                : cancelOpname.url({ opname: opname.id });

        router.post(
            url,
            {},
            {
                onFinish: () => {
                    setProcessing(false);
                    setConfirmAction(null);
                },
            },
        );
    };

    return (
        <>
            <Head title={`Opname ${opname.code}`} />
            <div className="flex flex-1 flex-col gap-6 px-4 py-6 md:px-6">
                <PageHeader
                    title={opname.code}
                    description={`${opname.outlet_name} (${opname.outlet_code}) · Dibuat oleh ${opname.creator_name}`}
                    meta={
                        <Badge variant="outline" className="rounded-full">
                            {opname.status_label}
                        </Badge>
                    }
                    actions={
                        <>
                            <Button variant="outline" size="sm" asChild>
                                <Link href={opnamesIndex.url()}>
                                    <ArrowLeft className="size-3.5" />
                                    Kembali
                                </Link>
                            </Button>
                            {canManage && opname.status === 'draft' && (
                                <>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() =>
                                            setConfirmAction('cancel')
                                        }
                                    >
                                        <XCircle className="size-3.5" />
                                        Batalkan draf
                                    </Button>
                                    <Button
                                        size="sm"
                                        onClick={() =>
                                            setConfirmAction('complete')
                                        }
                                    >
                                        <CheckCircle2 className="size-3.5" />
                                        Selesaikan &amp; terapkan
                                    </Button>
                                </>
                            )}
                        </>
                    }
                />

                {opname.notes && (
                    <div className="rounded-lg border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
                        {opname.notes}
                    </div>
                )}

                <div className="overflow-hidden rounded-lg border border-border bg-card">
                    <Table>
                        <TableHeader>
                            <TableRow className="hover:bg-transparent">
                                <TableHead>Produk / Varian</TableHead>
                                <TableHead className="hidden sm:table-cell">
                                    SKU
                                </TableHead>
                                <TableHead className="text-right">
                                    Stok sistem
                                </TableHead>
                                <TableHead className="text-right">
                                    Hasil hitung
                                </TableHead>
                                <TableHead className="text-right">
                                    Selisih
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {opname.items.map((item) => (
                                <TableRow key={item.id}>
                                    <TableCell>
                                        <p className="font-medium text-foreground">
                                            {item.product_name}
                                            {item.variant_name && (
                                                <span className="ml-1 text-xs font-normal text-muted-foreground">
                                                    ({item.variant_name})
                                                </span>
                                            )}
                                        </p>
                                    </TableCell>
                                    <TableCell className="hidden font-mono text-xs text-muted-foreground sm:table-cell">
                                        {item.sku}
                                    </TableCell>
                                    <TableCell className="text-right text-sm text-muted-foreground tabular-nums">
                                        {item.system_quantity}
                                    </TableCell>
                                    <TableCell className="text-right text-sm font-medium tabular-nums">
                                        {item.counted_quantity}
                                    </TableCell>
                                    <TableCell
                                        className={cn(
                                            'text-right font-mono text-sm font-semibold tabular-nums',
                                            item.difference === 0
                                                ? 'text-muted-foreground'
                                                : item.difference > 0
                                                  ? 'text-emerald-700 dark:text-emerald-400'
                                                  : 'text-destructive-foreground',
                                        )}
                                    >
                                        {item.difference > 0
                                            ? `+${item.difference}`
                                            : item.difference}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>
            </div>

            <ConfirmDialog
                open={confirmAction !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setConfirmAction(null);
                    }
                }}
                title={
                    confirmAction === 'complete'
                        ? 'Selesaikan stok opname?'
                        : 'Batalkan draf opname?'
                }
                description={
                    confirmAction === 'complete'
                        ? 'Stok outlet saat ini akan diperbarui sesuai hasil hitung fisik, dengan catatan pergerakan Stok Opname untuk setiap selisih.'
                        : 'Tidak ada jumlah stok atau catatan pergerakan yang akan diubah.'
                }
                confirmLabel={
                    confirmAction === 'complete'
                        ? 'Selesaikan & terapkan'
                        : 'Batalkan draf'
                }
                variant={confirmAction === 'cancel' ? 'destructive' : 'default'}
                processing={processing}
                onConfirm={handleConfirm}
            />
        </>
    );
}

StockOpnameShow.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Inventori', href: inventoryIndex.url() },
        { title: 'Stok opname', href: opnamesIndex.url() },
        { title: 'Detail', href: '#' },
    ],
};
