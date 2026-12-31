import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, ClipboardCheck } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { index as inventoryIndex } from '@/actions/App/Http/Controllers/InventoryController';
import {
    create as createOpname,
    index as opnamesIndex,
    store as storeOpname,
} from '@/actions/App/Http/Controllers/StockOpnameController';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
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

type CountRow = {
    product_id: number;
    product_variant_id: number | null;
    item_key: string;
    product_name: string;
    variant_name: string | null;
    sku: string;
    unit: string;
    system_quantity: number;
};

type Props = {
    outlets: { id: number; name: string; code: string }[];
    activeOutletId: number | null;
    items: CountRow[];
};

export default function StockOpnameCreate({
    outlets,
    activeOutletId,
    items,
}: Props) {
    const [counts, setCounts] = useState<Record<string, string>>(() => {
        const initial: Record<string, string> = {};
        for (const item of items) {
            initial[item.item_key] = String(item.system_quantity);
        }
        return initial;
    });
    const [notes, setNotes] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const varianceSummary = useMemo(() => {
        let changed = 0;
        let netDiff = 0;
        for (const item of items) {
            const counted = Number(
                counts[item.item_key] ?? item.system_quantity,
            );
            const diff =
                (Number.isFinite(counted) ? counted : 0) - item.system_quantity;
            if (diff !== 0) {
                changed++;
                netDiff += diff;
            }
        }
        return { changed, netDiff };
    }, [items, counts]);

    const handleOutletChange = (outletId: string) => {
        router.get(createOpname.url(), { outlet_id: outletId });
    };

    const submit = (completeNow: boolean) => {
        if (!activeOutletId || items.length === 0) {
            return;
        }
        setSubmitting(true);
        router.post(
            storeOpname.url(),
            {
                outlet_id: activeOutletId,
                notes,
                complete_now: completeNow,
                items: items.map((item) => ({
                    product_id: item.product_id,
                    product_variant_id: item.product_variant_id,
                    counted_quantity: Math.max(
                        0,
                        Number.parseInt(
                            counts[item.item_key] ??
                                String(item.system_quantity),
                            10,
                        ) || 0,
                    ),
                })),
            },
            {
                onFinish: () => setSubmitting(false),
            },
        );
    };

    const handleFormSubmit = (event: FormEvent) => {
        event.preventDefault();
        submit(true);
    };

    return (
        <>
            <Head title="Stok opname baru" />
            <form
                onSubmit={handleFormSubmit}
                className="flex flex-1 flex-col gap-6 px-4 py-6 md:px-6"
            >
                <PageHeader
                    title="Stok opname baru"
                    description="Masukkan jumlah stok fisik hasil hitung per barang. Penyelesaian akan otomatis mencatat selisih pergerakan stok."
                    actions={
                        <Button variant="outline" size="sm" asChild>
                            <Link href={opnamesIndex.url()}>
                                <ArrowLeft className="size-3.5" />
                                Kembali ke daftar opname
                            </Link>
                        </Button>
                    }
                />

                <div className="grid gap-4 rounded-lg border border-border bg-card p-5 sm:grid-cols-3">
                    <div className="grid gap-2">
                        <Label>Outlet</Label>
                        <Select
                            value={activeOutletId ? String(activeOutletId) : ''}
                            onValueChange={handleOutletChange}
                        >
                            <SelectTrigger className="w-full">
                                <SelectValue placeholder="Pilih outlet" />
                            </SelectTrigger>
                            <SelectContent>
                                {outlets.map((outlet) => (
                                    <SelectItem
                                        key={outlet.id}
                                        value={String(outlet.id)}
                                    >
                                        {outlet.name} ({outlet.code})
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="grid gap-2 sm:col-span-2">
                        <Label htmlFor="opname-notes">
                            Catatan sesi (opsional)
                        </Label>
                        <Textarea
                            id="opname-notes"
                            value={notes}
                            onChange={(event) => setNotes(event.target.value)}
                            placeholder="cth. Hitung rutin bulanan — rak depan"
                            rows={1}
                        />
                    </div>
                </div>

                <div className="overflow-hidden rounded-lg border border-border bg-card">
                    {items.length === 0 ? (
                        <EmptyState
                            icon={ClipboardCheck}
                            title="Tidak ada produk terlacak"
                            description="Tambahkan produk dengan pelacakan stok terlebih dahulu sebelum memulai stok opname."
                            className="rounded-none border-0"
                        />
                    ) : (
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
                                    <TableHead className="w-36 text-right">
                                        Hasil hitung
                                    </TableHead>
                                    <TableHead className="text-right">
                                        Selisih
                                    </TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {items.map((item) => {
                                    const rawVal =
                                        counts[item.item_key] ??
                                        String(item.system_quantity);
                                    const counted = Math.max(
                                        0,
                                        Number.parseInt(rawVal, 10) || 0,
                                    );
                                    const diff = counted - item.system_quantity;

                                    return (
                                        <TableRow key={item.item_key}>
                                            <TableCell>
                                                <p className="font-medium text-foreground">
                                                    {item.product_name}
                                                    {item.variant_name && (
                                                        <span className="ml-1 text-xs font-normal text-muted-foreground">
                                                            ({item.variant_name}
                                                            )
                                                        </span>
                                                    )}
                                                </p>
                                                <p className="text-xs text-muted-foreground">
                                                    {item.unit}
                                                </p>
                                            </TableCell>
                                            <TableCell className="hidden font-mono text-xs text-muted-foreground sm:table-cell">
                                                {item.sku}
                                            </TableCell>
                                            <TableCell className="text-right text-sm text-muted-foreground tabular-nums">
                                                {item.system_quantity}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <Input
                                                    type="number"
                                                    min="0"
                                                    value={rawVal}
                                                    onChange={(event) =>
                                                        setCounts((prev) => ({
                                                            ...prev,
                                                            [item.item_key]:
                                                                event.target
                                                                    .value,
                                                        }))
                                                    }
                                                    className="ml-auto h-8 w-24 text-right tabular-nums"
                                                />
                                            </TableCell>
                                            <TableCell
                                                className={cn(
                                                    'text-right font-mono text-sm font-medium tabular-nums',
                                                    diff === 0
                                                        ? 'text-muted-foreground'
                                                        : diff > 0
                                                          ? 'text-emerald-700 dark:text-emerald-400'
                                                          : 'text-destructive-foreground',
                                                )}
                                            >
                                                {diff > 0 ? `+${diff}` : diff}
                                            </TableCell>
                                        </TableRow>
                                    );
                                })}
                            </TableBody>
                        </Table>
                    )}
                </div>

                {items.length > 0 && (
                    <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-sm text-muted-foreground tabular-nums">
                            <span className="font-medium text-foreground">
                                {varianceSummary.changed}
                            </span>{' '}
                            barang berselisih (total{' '}
                            <span className="font-mono font-medium text-foreground">
                                {varianceSummary.netDiff > 0
                                    ? `+${varianceSummary.netDiff}`
                                    : varianceSummary.netDiff}
                            </span>
                            )
                        </p>
                        <div className="flex items-center gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                disabled={submitting}
                                onClick={() => submit(false)}
                            >
                                Simpan draf
                            </Button>
                            <Button
                                type="submit"
                                disabled={submitting}
                                data-test="complete-opname-button"
                            >
                                {submitting && <Spinner />}
                                Selesaikan &amp; terapkan
                            </Button>
                        </div>
                    </div>
                )}
            </form>
        </>
    );
}

StockOpnameCreate.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Inventori', href: inventoryIndex.url() },
        { title: 'Stok opname', href: opnamesIndex.url() },
        { title: 'Hitung baru', href: '#' },
    ],
};
