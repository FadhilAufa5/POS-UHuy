import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowDownToLine,
    ClipboardCheck,
    History,
    Search,
    SlidersHorizontal,
    Warehouse,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
    adjust as adjustStock,
    index as inventoryIndex,
    movements as movementsIndex,
    stockIn,
    updateMinStock,
} from '@/actions/App/Http/Controllers/InventoryController';
import {
    create as createOpname,
    index as opnamesIndex,
} from '@/actions/App/Http/Controllers/StockOpnameController';
import { EmptyState } from '@/components/empty-state';
import InputError from '@/components/input-error';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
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
import { formatCurrency } from '@/lib/currency';
import { cn } from '@/lib/utils';
import { dashboard } from '@/routes';

type StockItem = {
    stock_id: number | null;
    outlet_id: number;
    product_id: number;
    product_variant_id: number | null;
    item_key: string;
    product_name: string;
    variant_name: string | null;
    sku: string;
    category_name: string | null;
    unit: string;
    cost_price: number;
    quantity: number;
    min_stock: number;
    is_low_stock: boolean;
};

type Props = {
    outlets: {
        id: number;
        name: string;
        code: string;
        is_primary: boolean;
        is_active: boolean;
    }[];
    activeOutletId: number | null;
    items: StockItem[];
    summary: {
        totalSkus: number;
        totalUnits: number;
        lowStockCount: number;
        outOfStockCount: number;
    };
    filters: {
        search: string;
        filter: 'all' | 'low_stock' | 'out_of_stock';
    };
    currency: string;
    canManage: boolean;
};

export default function InventoryIndex({
    outlets,
    activeOutletId,
    items,
    summary,
    filters,
    currency,
    canManage,
}: Props) {
    const [searchValue, setSearchValue] = useState(filters.search);
    const [stockInTarget, setStockInTarget] = useState<StockItem | null>(null);
    const [adjustTarget, setAdjustTarget] = useState<StockItem | null>(null);
    const [minStockTarget, setMinStockTarget] = useState<StockItem | null>(
        null,
    );

    const stockInForm = useForm({
        outlet_id: activeOutletId ?? 0,
        product_id: 0,
        product_variant_id: null as number | null,
        quantity: '1',
        unit_cost: '',
        reference_code: '',
        reason: 'Stok masuk diterima',
        notes: '',
    });

    const adjustForm = useForm({
        outlet_id: activeOutletId ?? 0,
        product_id: 0,
        product_variant_id: null as number | null,
        quantity_change: '',
        reason: '',
        notes: '',
    });

    const minStockForm = useForm({
        outlet_id: activeOutletId ?? 0,
        product_id: 0,
        product_variant_id: null as number | null,
        min_stock: '5',
    });

    const applyFilters = (next: {
        outlet_id?: number;
        search?: string;
        filter?: string;
    }) => {
        const outletId = next.outlet_id ?? activeOutletId;
        const search = (next.search ?? searchValue).trim();
        const filter = next.filter ?? filters.filter;

        router.get(
            inventoryIndex.url(),
            {
                ...(outletId ? { outlet_id: outletId } : {}),
                ...(search ? { search } : {}),
                ...(filter !== 'all' ? { filter } : {}),
            },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    const openStockIn = (item: StockItem) => {
        setStockInTarget(item);
        stockInForm.clearErrors();
        stockInForm.setData({
            outlet_id: item.outlet_id,
            product_id: item.product_id,
            product_variant_id: item.product_variant_id,
            quantity: '10',
            unit_cost: String(item.cost_price),
            reference_code: '',
            reason: 'Restok dari pemasok',
            notes: '',
        });
    };

    const openAdjust = (item: StockItem) => {
        setAdjustTarget(item);
        adjustForm.clearErrors();
        adjustForm.setData({
            outlet_id: item.outlet_id,
            product_id: item.product_id,
            product_variant_id: item.product_variant_id,
            quantity_change: '',
            reason: '',
            notes: '',
        });
    };

    const openMinStock = (item: StockItem) => {
        setMinStockTarget(item);
        minStockForm.clearErrors();
        minStockForm.setData({
            outlet_id: item.outlet_id,
            product_id: item.product_id,
            product_variant_id: item.product_variant_id,
            min_stock: String(item.min_stock),
        });
    };

    const submitStockIn = (event: FormEvent) => {
        event.preventDefault();
        stockInForm.post(stockIn.url(), {
            preserveScroll: true,
            onSuccess: () => setStockInTarget(null),
        });
    };

    const submitAdjust = (event: FormEvent) => {
        event.preventDefault();
        adjustForm.post(adjustStock.url(), {
            preserveScroll: true,
            onSuccess: () => setAdjustTarget(null),
        });
    };

    const submitMinStock = (event: FormEvent) => {
        event.preventDefault();
        minStockForm.patch(updateMinStock.url(), {
            preserveScroll: true,
            onSuccess: () => setMinStockTarget(null),
        });
    };

    const filterTabs = [
        { value: 'all', label: 'Semua barang', count: summary.totalSkus },
        {
            value: 'low_stock',
            label: 'Stok menipis',
            count: summary.lowStockCount,
        },
        {
            value: 'out_of_stock',
            label: 'Stok habis',
            count: summary.outOfStockCount,
        },
    ];

    return (
        <>
            <Head title="Inventori" />
            <div className="flex flex-1 flex-col gap-6 px-4 py-6 md:px-6">
                <PageHeader
                    title="Inventori"
                    description="Saldo stok per outlet, batas stok minimum, dan riwayat pergerakan stok yang dapat diaudit."
                    actions={
                        <>
                            <Button variant="outline" size="sm" asChild>
                                <Link href={movementsIndex.url()}>
                                    <History className="size-3.5" />
                                    Riwayat stok
                                </Link>
                            </Button>
                            <Button variant="outline" size="sm" asChild>
                                <Link href={opnamesIndex.url()}>
                                    <ClipboardCheck className="size-3.5" />
                                    Stok opname
                                </Link>
                            </Button>
                            {canManage && activeOutletId && (
                                <Button size="sm" asChild>
                                    <Link
                                        href={createOpname.url({
                                            query: {
                                                outlet_id: activeOutletId,
                                            },
                                        })}
                                    >
                                        Mulai opname
                                    </Link>
                                </Button>
                            )}
                        </>
                    }
                />

                <section className="grid grid-cols-2 divide-y divide-border rounded-lg border border-border bg-card lg:grid-cols-4 lg:divide-x lg:divide-y-0">
                    <div className="space-y-1 p-4">
                        <p className="text-xs text-muted-foreground">
                            SKU terlacak
                        </p>
                        <p className="text-2xl font-semibold tabular-nums">
                            {summary.totalSkus}
                        </p>
                    </div>
                    <div className="space-y-1 border-l border-border p-4 lg:border-l-0">
                        <p className="text-xs text-muted-foreground">
                            Total unit
                        </p>
                        <p className="text-2xl font-semibold tabular-nums">
                            {summary.totalUnits}
                        </p>
                    </div>
                    <div className="space-y-1 p-4">
                        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            Peringatan stok menipis
                            {summary.lowStockCount > 0 && (
                                <AlertTriangle className="size-3.5 text-amber-600 dark:text-amber-400" />
                            )}
                        </p>
                        <p className="text-2xl font-semibold text-amber-700 tabular-nums dark:text-amber-400">
                            {summary.lowStockCount}
                        </p>
                    </div>
                    <div className="space-y-1 border-l border-border p-4 lg:border-l-0">
                        <p className="text-xs text-muted-foreground">
                            Stok habis
                        </p>
                        <p className="text-2xl font-semibold tabular-nums">
                            {summary.outOfStockCount}
                        </p>
                    </div>
                </section>

                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex flex-wrap items-center gap-2">
                        {outlets.length > 0 && (
                            <Select
                                value={
                                    activeOutletId ? String(activeOutletId) : ''
                                }
                                onValueChange={(value) =>
                                    applyFilters({ outlet_id: Number(value) })
                                }
                            >
                                <SelectTrigger className="h-9 w-52 bg-card">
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
                        )}

                        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-border bg-card p-1">
                            {filterTabs.map((tab) => (
                                <button
                                    key={tab.value}
                                    type="button"
                                    onClick={() =>
                                        applyFilters({ filter: tab.value })
                                    }
                                    className={cn(
                                        'inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors',
                                        filters.filter === tab.value
                                            ? 'bg-primary text-primary-foreground'
                                            : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                                    )}
                                >
                                    {tab.label}
                                    <span className="tabular-nums opacity-75">
                                        {tab.count}
                                    </span>
                                </button>
                            ))}
                        </div>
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
                                placeholder="Cari produk atau SKU..."
                                className="h-9 pl-8 text-sm"
                            />
                        </div>
                        <Button type="submit" variant="outline" size="sm">
                            Cari
                        </Button>
                    </form>
                </div>

                <div className="overflow-hidden rounded-lg border border-border bg-card">
                    {items.length === 0 ? (
                        <EmptyState
                            icon={Warehouse}
                            title="Barang inventori tidak ditemukan"
                            description="Tambahkan produk terlacak atau ubah outlet/filter Anda."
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
                                        Tersedia
                                    </TableHead>
                                    <TableHead className="hidden text-right md:table-cell">
                                        Minimum
                                    </TableHead>
                                    <TableHead>Status</TableHead>
                                    {canManage && (
                                        <TableHead className="text-right">
                                            Aksi
                                        </TableHead>
                                    )}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {items.map((item) => (
                                    <TableRow key={item.item_key}>
                                        <TableCell>
                                            <p className="font-medium text-foreground">
                                                {item.product_name}
                                                {item.variant_name && (
                                                    <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                                                        — {item.variant_name}
                                                    </span>
                                                )}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                {item.category_name ||
                                                    'Tanpa kategori'}{' '}
                                                · {item.unit} · Modal{' '}
                                                {formatCurrency(
                                                    item.cost_price,
                                                    currency,
                                                )}
                                            </p>
                                        </TableCell>
                                        <TableCell className="hidden font-mono text-xs text-muted-foreground sm:table-cell">
                                            {item.sku}
                                        </TableCell>
                                        <TableCell className="text-right text-sm font-semibold tabular-nums">
                                            {item.quantity}
                                        </TableCell>
                                        <TableCell className="hidden text-right text-xs text-muted-foreground tabular-nums md:table-cell">
                                            {canManage ? (
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        openMinStock(item)
                                                    }
                                                    className="underline decoration-dashed underline-offset-4 hover:text-foreground"
                                                >
                                                    {item.min_stock}
                                                </button>
                                            ) : (
                                                item.min_stock
                                            )}
                                        </TableCell>
                                        <TableCell>
                                            {item.quantity <= 0 ? (
                                                <Badge
                                                    variant="destructive"
                                                    className="rounded-full px-2.5 py-0.5 text-[11px]"
                                                >
                                                    Stok habis
                                                </Badge>
                                            ) : item.is_low_stock ? (
                                                <Badge
                                                    variant="outline"
                                                    className="rounded-full border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                                                >
                                                    Stok menipis
                                                </Badge>
                                            ) : (
                                                <Badge
                                                    variant="outline"
                                                    className="rounded-full border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300"
                                                >
                                                    Tersedia
                                                </Badge>
                                            )}
                                        </TableCell>
                                        {canManage && (
                                            <TableCell className="text-right">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        className="h-8 px-2.5 text-xs"
                                                        onClick={() =>
                                                            openStockIn(item)
                                                        }
                                                    >
                                                        <ArrowDownToLine className="size-3.5" />
                                                        <span className="hidden sm:inline">
                                                            Stok masuk
                                                        </span>
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        className="h-8 px-2.5 text-xs"
                                                        onClick={() =>
                                                            openAdjust(item)
                                                        }
                                                    >
                                                        <SlidersHorizontal className="size-3.5" />
                                                        <span className="hidden sm:inline">
                                                            Sesuaikan
                                                        </span>
                                                    </Button>
                                                </div>
                                            </TableCell>
                                        )}
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    )}
                </div>
            </div>

            <Dialog
                open={stockInTarget !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setStockInTarget(null);
                    }
                }}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Stok masuk</DialogTitle>
                        <DialogDescription>
                            {stockInTarget
                                ? `Tambahkan stok masuk untuk ${stockInTarget.product_name}${stockInTarget.variant_name ? ` (${stockInTarget.variant_name})` : ''}. Saldo saat ini: ${stockInTarget.quantity}.`
                                : ''}
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitStockIn} className="space-y-4">
                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="in-qty">Jumlah</Label>
                                <Input
                                    id="in-qty"
                                    type="number"
                                    min="1"
                                    value={stockInForm.data.quantity}
                                    onChange={(event) =>
                                        stockInForm.setData(
                                            'quantity',
                                            event.target.value,
                                        )
                                    }
                                    className="tabular-nums"
                                    required
                                />
                                <InputError
                                    message={stockInForm.errors.quantity}
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="in-cost">
                                    Harga modal/unit
                                </Label>
                                <Input
                                    id="in-cost"
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={stockInForm.data.unit_cost}
                                    onChange={(event) =>
                                        stockInForm.setData(
                                            'unit_cost',
                                            event.target.value,
                                        )
                                    }
                                    className="tabular-nums"
                                />
                            </div>
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="in-ref">
                                Kode referensi{' '}
                                <span className="text-muted-foreground">
                                    (opsional, cth. PO-102)
                                </span>
                            </Label>
                            <Input
                                id="in-ref"
                                value={stockInForm.data.reference_code}
                                onChange={(event) =>
                                    stockInForm.setData(
                                        'reference_code',
                                        event.target.value,
                                    )
                                }
                            />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="in-reason">Alasan</Label>
                            <Input
                                id="in-reason"
                                value={stockInForm.data.reason}
                                onChange={(event) =>
                                    stockInForm.setData(
                                        'reason',
                                        event.target.value,
                                    )
                                }
                            />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="in-notes">Catatan (opsional)</Label>
                            <Textarea
                                id="in-notes"
                                value={stockInForm.data.notes}
                                onChange={(event) =>
                                    stockInForm.setData(
                                        'notes',
                                        event.target.value,
                                    )
                                }
                                rows={2}
                            />
                        </div>
                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setStockInTarget(null)}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={stockInForm.processing}
                            >
                                {stockInForm.processing && <Spinner />}
                                Catat stok masuk
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog
                open={adjustTarget !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setAdjustTarget(null);
                    }
                }}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Penyesuaian stok</DialogTitle>
                        <DialogDescription>
                            {adjustTarget
                                ? `Gunakan selisih positif atau negatif untuk ${adjustTarget.product_name}${adjustTarget.variant_name ? ` (${adjustTarget.variant_name})` : ''}. Saldo saat ini: ${adjustTarget.quantity}.`
                                : ''}
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitAdjust} className="space-y-4">
                        <div className="grid gap-2">
                            <Label htmlFor="adj-delta">
                                Perubahan jumlah (cth. -2 atau 5)
                            </Label>
                            <Input
                                id="adj-delta"
                                type="number"
                                value={adjustForm.data.quantity_change}
                                onChange={(event) =>
                                    adjustForm.setData(
                                        'quantity_change',
                                        event.target.value,
                                    )
                                }
                                placeholder="-2"
                                className="tabular-nums"
                                required
                            />
                            <InputError
                                message={adjustForm.errors.quantity_change}
                            />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="adj-reason">Alasan</Label>
                            <Input
                                id="adj-reason"
                                value={adjustForm.data.reason}
                                onChange={(event) =>
                                    adjustForm.setData(
                                        'reason',
                                        event.target.value,
                                    )
                                }
                                placeholder="Rusak, kedaluwarsa, salah hitung..."
                                required
                            />
                            <InputError message={adjustForm.errors.reason} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="adj-notes">
                                Catatan (opsional)
                            </Label>
                            <Textarea
                                id="adj-notes"
                                value={adjustForm.data.notes}
                                onChange={(event) =>
                                    adjustForm.setData(
                                        'notes',
                                        event.target.value,
                                    )
                                }
                                rows={2}
                            />
                        </div>
                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setAdjustTarget(null)}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={adjustForm.processing}
                            >
                                {adjustForm.processing && <Spinner />}
                                Terapkan penyesuaian
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog
                open={minStockTarget !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setMinStockTarget(null);
                    }
                }}
            >
                <DialogContent className="sm:max-w-sm">
                    <DialogHeader>
                        <DialogTitle>Batas stok minimum</DialogTitle>
                        <DialogDescription>
                            {minStockTarget
                                ? `Beri peringatan kepada pemilik & manajer saat stok ${minStockTarget.product_name} mencapai atau di bawah batas ini.`
                                : ''}
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitMinStock} className="space-y-4">
                        <div className="grid gap-2">
                            <Label htmlFor="min-stock-val">Unit minimum</Label>
                            <Input
                                id="min-stock-val"
                                type="number"
                                min="0"
                                value={minStockForm.data.min_stock}
                                onChange={(event) =>
                                    minStockForm.setData(
                                        'min_stock',
                                        event.target.value,
                                    )
                                }
                                className="tabular-nums"
                                required
                            />
                        </div>
                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setMinStockTarget(null)}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={minStockForm.processing}
                            >
                                {minStockForm.processing && <Spinner />}
                                Simpan
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}

InventoryIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Inventori', href: inventoryIndex.url() },
    ],
};
