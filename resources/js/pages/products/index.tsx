import { Head, Link, router } from '@inertiajs/react';
import {
    Archive,
    ArchiveRestore,
    MoreHorizontal,
    Package,
    Pencil,
    Plus,
    Search,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
    archive as archiveProduct,
    create as createProduct,
    edit as editProduct,
    index as productsIndex,
    restore as restoreProduct,
} from '@/actions/App/Http/Controllers/ProductController';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { EmptyState } from '@/components/empty-state';
import { TableRowsSkeleton } from '@/components/loading-skeletons';
import { PageHeader } from '@/components/page-header';
import { Pagination } from '@/components/pagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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
import { cn } from '@/lib/utils';
import { dashboard } from '@/routes';
import type { PaginatedResponse } from '@/types';

type ProductRow = {
    id: number;
    name: string;
    sku: string;
    barcode: string | null;
    category_name: string | null;
    image_url: string | null;
    cost_price: number;
    selling_price: number;
    unit: string;
    status: 'active' | 'draft' | 'archived';
    status_label: string;
    track_stock: boolean;
    has_variants: boolean;
    variants_count: number;
    min_stock: number;
    total_stock: number;
};

type Props = {
    products: PaginatedResponse<ProductRow>;
    categories: { id: number; name: string }[];
    filters: {
        search: string;
        category_id: string;
        status: string;
    };
    summary: {
        total: number;
        active: number;
        draft: number;
        archived: number;
    };
    currency: string;
    canManage: boolean;
};

const statusBadgeStyles: Record<ProductRow['status'], string> = {
    active: 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300',
    draft: 'border-border bg-secondary text-secondary-foreground',
    archived: 'border-border bg-muted/70 text-muted-foreground',
};

export default function ProductsIndex({
    products,
    categories,
    filters,
    summary,
    currency,
    canManage,
}: Props) {
    const [searchValue, setSearchValue] = useState(filters.search);
    const [isLoading, setIsLoading] = useState(false);
    const [archiveTarget, setArchiveTarget] = useState<ProductRow | null>(null);
    const [archiving, setArchiving] = useState(false);

    const applyFilters = (next: {
        search?: string;
        category_id?: string;
        status?: string;
    }) => {
        const search = (next.search ?? searchValue).trim();
        const categoryId = next.category_id ?? filters.category_id;
        const status = next.status ?? filters.status;

        router.get(
            productsIndex.url(),
            {
                ...(search ? { search } : {}),
                ...(categoryId !== 'all' ? { category_id: categoryId } : {}),
                ...(status !== 'open' ? { status } : {}),
            },
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
                onStart: () => setIsLoading(true),
                onFinish: () => setIsLoading(false),
            },
        );
    };

    const handleSearchSubmit = (event: FormEvent) => {
        event.preventDefault();
        applyFilters({ search: searchValue });
    };

    const handleArchive = () => {
        if (!archiveTarget) {
            return;
        }
        setArchiving(true);
        router.patch(
            archiveProduct.url({ product: archiveTarget.id }),
            {},
            {
                preserveScroll: true,
                onFinish: () => {
                    setArchiving(false);
                    setArchiveTarget(null);
                },
            },
        );
    };

    const handleRestore = (product: ProductRow) => {
        router.patch(
            restoreProduct.url({ product: product.id }),
            {},
            { preserveScroll: true },
        );
    };

    const hasFilters =
        filters.search !== '' ||
        filters.category_id !== 'all' ||
        filters.status !== 'open';

    const statusTabs = [
        {
            value: 'open',
            label: 'Aktif & Draf',
            count: summary.active + summary.draft,
        },
        { value: 'active', label: 'Aktif', count: summary.active },
        { value: 'draft', label: 'Draf', count: summary.draft },
        { value: 'archived', label: 'Arsip', count: summary.archived },
    ];

    return (
        <>
            <Head title="Produk" />
            <div className="flex flex-1 flex-col gap-6 px-4 py-6 md:px-6">
                <PageHeader
                    title="Produk"
                    description="Kelola daftar katalog, harga, SKU, barcode, dan varian opsional."
                    actions={
                        canManage ? (
                            <Button size="sm" asChild>
                                <Link
                                    href={createProduct.url()}
                                    data-test="create-product-button"
                                >
                                    <Plus className="size-4" />
                                    Tambah produk
                                </Link>
                            </Button>
                        ) : undefined
                    }
                />

                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex flex-wrap items-center gap-1 self-start rounded-lg border border-border bg-card p-1">
                        {statusTabs.map((tab) => (
                            <button
                                key={tab.value}
                                type="button"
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

                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                        <Select
                            value={filters.category_id}
                            onValueChange={(value) =>
                                applyFilters({ category_id: value })
                            }
                        >
                            <SelectTrigger className="h-9 w-full sm:w-44">
                                <SelectValue placeholder="Semua kategori" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">
                                    Semua kategori
                                </SelectItem>
                                {categories.map((category) => (
                                    <SelectItem
                                        key={category.id}
                                        value={String(category.id)}
                                    >
                                        {category.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        <form
                            onSubmit={handleSearchSubmit}
                            className="flex items-center gap-2"
                        >
                            <div className="relative flex-1 sm:w-60">
                                <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    value={searchValue}
                                    onChange={(event) =>
                                        setSearchValue(event.target.value)
                                    }
                                    placeholder="Cari nama, SKU, barcode..."
                                    className="h-9 pl-8 text-sm"
                                />
                            </div>
                            <Button type="submit" variant="outline" size="sm">
                                Cari
                            </Button>
                        </form>
                    </div>
                </div>

                <div className="overflow-hidden rounded-lg border border-border bg-card">
                    {isLoading ? (
                        <TableRowsSkeleton rows={6} columns={6} />
                    ) : products.data.length === 0 ? (
                        <EmptyState
                            icon={Package}
                            title={
                                hasFilters
                                    ? 'Produk tidak ditemukan'
                                    : 'Belum ada produk'
                            }
                            description={
                                hasFilters
                                    ? 'Sesuaikan pencarian, kategori, atau filter status Anda.'
                                    : 'Tambahkan produk pertama lengkap dengan SKU, harga, dan varian opsional.'
                            }
                            className="rounded-none border-0"
                            action={
                                hasFilters ? (
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => {
                                            setSearchValue('');
                                            applyFilters({
                                                search: '',
                                                category_id: 'all',
                                                status: 'open',
                                            });
                                        }}
                                    >
                                        Hapus filter
                                    </Button>
                                ) : canManage ? (
                                    <Button size="sm" asChild>
                                        <Link href={createProduct.url()}>
                                            <Plus className="size-4" />
                                            Tambah produk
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
                                        <TableHead>Produk</TableHead>
                                        <TableHead className="hidden sm:table-cell">
                                            SKU
                                        </TableHead>
                                        <TableHead className="hidden md:table-cell">
                                            Kategori
                                        </TableHead>
                                        <TableHead className="text-right">
                                            Harga
                                        </TableHead>
                                        <TableHead className="hidden text-right lg:table-cell">
                                            Total stok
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
                                    {products.data.map((product) => (
                                        <TableRow key={product.id}>
                                            <TableCell>
                                                <div className="flex items-center gap-3">
                                                    <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-muted/40">
                                                        {product.image_url ? (
                                                            <img
                                                                src={
                                                                    product.image_url
                                                                }
                                                                alt={
                                                                    product.name
                                                                }
                                                                className="size-full object-cover"
                                                            />
                                                        ) : (
                                                            <Package className="size-4 text-muted-foreground/60" />
                                                        )}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="flex flex-wrap items-center gap-1.5">
                                                            <span className="truncate font-medium text-foreground">
                                                                {product.name}
                                                            </span>
                                                            {product.has_variants && (
                                                                <Badge
                                                                    variant="secondary"
                                                                    className="px-1.5 py-0 text-[10px]"
                                                                >
                                                                    {
                                                                        product.variants_count
                                                                    }{' '}
                                                                    varian
                                                                </Badge>
                                                            )}
                                                        </div>
                                                        <p className="truncate text-xs text-muted-foreground">
                                                            <span className="font-mono sm:hidden">
                                                                {product.sku}{' '}
                                                                ·{' '}
                                                            </span>
                                                            {product.unit}
                                                            {product.barcode
                                                                ? ` · ${product.barcode}`
                                                                : ''}
                                                        </p>
                                                    </div>
                                                </div>
                                            </TableCell>
                                            <TableCell className="hidden font-mono text-xs text-muted-foreground sm:table-cell">
                                                {product.sku}
                                            </TableCell>
                                            <TableCell className="hidden text-sm text-muted-foreground md:table-cell">
                                                {product.category_name || '—'}
                                            </TableCell>
                                            <TableCell className="text-right tabular-nums">
                                                <p className="font-medium text-foreground">
                                                    {formatCurrency(
                                                        product.selling_price,
                                                        currency,
                                                    )}
                                                </p>
                                                <p className="text-xs text-muted-foreground">
                                                    Modal{' '}
                                                    {formatCurrency(
                                                        product.cost_price,
                                                        currency,
                                                    )}
                                                </p>
                                            </TableCell>
                                            <TableCell className="hidden text-right text-sm tabular-nums lg:table-cell">
                                                {product.track_stock ? (
                                                    <span
                                                        className={
                                                            product.total_stock <=
                                                            product.min_stock
                                                                ? 'font-medium text-amber-700 dark:text-amber-400'
                                                                : 'text-foreground'
                                                        }
                                                    >
                                                        {product.total_stock}
                                                    </span>
                                                ) : (
                                                    <span className="text-xs text-muted-foreground">
                                                        Tidak dilacak
                                                    </span>
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                <Badge
                                                    variant="outline"
                                                    className={cn(
                                                        'rounded-full px-2.5 py-0.5 text-[11px] font-medium',
                                                        statusBadgeStyles[
                                                            product.status
                                                        ],
                                                    )}
                                                >
                                                    {product.status_label}
                                                </Badge>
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
                                                                aria-label={`Aksi untuk ${product.name}`}
                                                            >
                                                                <MoreHorizontal className="size-4" />
                                                            </Button>
                                                        </DropdownMenuTrigger>
                                                        <DropdownMenuContent align="end">
                                                            <DropdownMenuItem
                                                                asChild
                                                            >
                                                                <Link
                                                                    href={editProduct.url(
                                                                        {
                                                                            product:
                                                                                product.id,
                                                                        },
                                                                    )}
                                                                >
                                                                    <Pencil className="size-3.5" />
                                                                    Ubah produk
                                                                </Link>
                                                            </DropdownMenuItem>
                                                            <DropdownMenuSeparator />
                                                            {product.status ===
                                                            'archived' ? (
                                                                <DropdownMenuItem
                                                                    onClick={() =>
                                                                        handleRestore(
                                                                            product,
                                                                        )
                                                                    }
                                                                >
                                                                    <ArchiveRestore className="size-3.5" />
                                                                    Pulihkan
                                                                    produk
                                                                </DropdownMenuItem>
                                                            ) : (
                                                                <DropdownMenuItem
                                                                    variant="destructive"
                                                                    onClick={() =>
                                                                        setArchiveTarget(
                                                                            product,
                                                                        )
                                                                    }
                                                                >
                                                                    <Archive className="size-3.5" />
                                                                    Arsipkan
                                                                    produk
                                                                </DropdownMenuItem>
                                                            )}
                                                        </DropdownMenuContent>
                                                    </DropdownMenu>
                                                </TableCell>
                                            )}
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                            <Pagination data={products} />
                        </>
                    )}
                </div>
            </div>

            <ConfirmDialog
                open={archiveTarget !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setArchiveTarget(null);
                    }
                }}
                title="Arsipkan produk"
                description={
                    archiveTarget
                        ? `Arsipkan "${archiveTarget.name}"? Produk akan disembunyikan dari kasir (POS), sementara riwayat penjualan dan pergerakan stok tetap tersimpan.`
                        : ''
                }
                confirmLabel="Arsipkan produk"
                variant="destructive"
                processing={archiving}
                onConfirm={handleArchive}
            />
        </>
    );
}

ProductsIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Produk', href: productsIndex.url() },
    ],
};
