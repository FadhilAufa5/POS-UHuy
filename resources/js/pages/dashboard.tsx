import { Head, Link, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowRight,
    ArrowUpRight,
    Calculator,
    CheckCircle2,
    Circle,
    Receipt,
} from 'lucide-react';
import { index as inventoryIndex } from '@/actions/App/Http/Controllers/InventoryController';
import { index as outletsIndex } from '@/actions/App/Http/Controllers/OutletController';
import { index as posIndex } from '@/actions/App/Http/Controllers/PosController';
import { index as productsIndex } from '@/actions/App/Http/Controllers/ProductController';
import {
    index as salesIndex,
    show as showSale,
} from '@/actions/App/Http/Controllers/SaleController';
import { index as teamIndex } from '@/actions/App/Http/Controllers/TeamMemberController';
import { PageHeader } from '@/components/page-header';
import { RoleBadge, StatusBadge } from '@/components/status-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatCurrency } from '@/lib/currency';
import { hasPermission } from '@/lib/permissions';
import { dashboard } from '@/routes';
import type { BusinessRoleValue, MembershipStatusValue } from '@/types';

type DashboardProps = {
    business: {
        id: number;
        name: string;
        businessType: string;
        businessTypeLabel: string;
        city: string | null;
        country: string;
        currency: string;
        timezone: string;
        onboardingCompletedAt: string | null;
    };
    stats: {
        todayRevenue: number | null;
        todayTransactions: number | null;
        activeProductsCount: number;
        lowStockCount: number;
        outletsCount: number;
        activeOutletsCount: number;
        membersCount: number | null;
        activeMembersCount: number | null;
        roleLabel: string;
        roleStatus: MembershipStatusValue;
        grantedPermissionsCount: number;
    };
    recentSales: {
        id: number;
        invoiceNumber: string;
        customerName: string;
        outletName: string;
        grandTotal: number;
        paymentMethodLabel: string;
        soldAt: string | null;
    }[];
    recentOutlets: {
        id: number;
        name: string;
        code: string;
        city: string | null;
        isPrimary: boolean;
        isActive: boolean;
    }[];
    recentMembers: {
        id: number;
        name: string;
        email: string;
        role: BusinessRoleValue;
        roleLabel: string;
        status: MembershipStatusValue;
        statusLabel: string;
    }[];
    checklist: {
        id: string;
        title: string;
        description: string;
        completed: boolean;
        href: string;
    }[];
};

export default function Dashboard({
    business,
    stats,
    recentSales,
    recentOutlets,
    recentMembers,
    checklist,
}: DashboardProps) {
    const { auth, tenant } = usePage().props;
    const permissions = tenant?.permissions ?? [];
    const completedSteps = checklist.filter((item) => item.completed).length;
    const completionPct = Math.round(
        (completedSteps / Math.max(checklist.length, 1)) * 100,
    );

    return (
        <>
            <Head title="Dashboard" />
            <div className="flex flex-1 flex-col gap-6 px-4 py-6 md:px-6">
                <PageHeader
                    title={`Selamat datang kembali, ${auth.user.name.split(' ')[0]}`}
                    description={`${business.name} · ${business.businessTypeLabel}${business.city ? ` · ${business.city}` : ''} · ${business.currency}`}
                    meta={
                        tenant.role && tenant.roleLabel ? (
                            <RoleBadge
                                role={tenant.role}
                                label={tenant.roleLabel}
                            />
                        ) : undefined
                    }
                    actions={
                        <>
                            {hasPermission(permissions, 'products.view') && (
                                <Button variant="outline" size="sm" asChild>
                                    <Link href={productsIndex.url()}>
                                        Produk
                                    </Link>
                                </Button>
                            )}
                            {hasPermission(permissions, 'pos.operate') && (
                                <Button size="sm" asChild>
                                    <Link href={posIndex.url()}>
                                        <Calculator className="size-3.5" />
                                        Buka Kasir
                                    </Link>
                                </Button>
                            )}
                        </>
                    }
                />

                <section
                    aria-label="Metrik bisnis"
                    className="grid grid-cols-2 divide-y divide-border rounded-lg border border-border bg-card lg:grid-cols-4 lg:divide-x lg:divide-y-0"
                >
                    <div className="space-y-1 p-4 sm:p-5">
                        {stats.todayRevenue !== null ? (
                            <>
                                <p className="text-xs font-medium text-muted-foreground">
                                    Penjualan hari ini
                                </p>
                                <p className="text-xl font-semibold tracking-tight tabular-nums sm:text-2xl">
                                    {formatCurrency(
                                        stats.todayRevenue,
                                        business.currency,
                                    )}
                                </p>
                                <p className="text-xs text-muted-foreground tabular-nums">
                                    {stats.todayTransactions ?? 0} transaksi
                                    selesai
                                </p>
                            </>
                        ) : (
                            <>
                                <p className="text-xs font-medium text-muted-foreground">
                                    Akses Anda
                                </p>
                                <p className="text-xl font-semibold tracking-tight sm:text-2xl">
                                    {stats.roleLabel}
                                </p>
                                <p className="text-xs text-muted-foreground tabular-nums">
                                    {stats.grantedPermissionsCount} izin
                                    diberikan
                                </p>
                            </>
                        )}
                    </div>
                    <div className="space-y-1 border-l border-border p-4 sm:p-5 lg:border-l-0">
                        <p className="text-xs font-medium text-muted-foreground">
                            Produk aktif
                        </p>
                        <p className="text-xl font-semibold tracking-tight tabular-nums sm:text-2xl">
                            {stats.activeProductsCount}
                        </p>
                        <p className="text-xs text-muted-foreground tabular-nums">
                            {stats.activeOutletsCount} outlet aktif
                        </p>
                    </div>
                    <div className="space-y-1 p-4 sm:p-5">
                        <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                            Stok menipis
                            {stats.lowStockCount > 0 && (
                                <AlertTriangle className="size-3.5 text-amber-600 dark:text-amber-400" />
                            )}
                        </p>
                        <p className="text-xl font-semibold tracking-tight tabular-nums sm:text-2xl">
                            {stats.lowStockCount}
                        </p>
                        <Link
                            href={inventoryIndex.url({
                                query: { filter: 'low_stock' },
                            })}
                            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                        >
                            Periksa stok
                            <ArrowRight className="size-3" />
                        </Link>
                    </div>
                    <div className="space-y-1 border-l border-border p-4 sm:p-5 lg:border-l-0">
                        {stats.activeMembersCount !== null ? (
                            <>
                                <p className="text-xs font-medium text-muted-foreground">
                                    Anggota tim
                                </p>
                                <p className="text-xl font-semibold tracking-tight tabular-nums sm:text-2xl">
                                    {stats.activeMembersCount}
                                </p>
                                <p className="text-xs text-muted-foreground tabular-nums">
                                    {stats.roleLabel} ·{' '}
                                    {stats.grantedPermissionsCount} izin
                                </p>
                            </>
                        ) : (
                            <>
                                <p className="text-xs font-medium text-muted-foreground">
                                    Outlet aktif
                                </p>
                                <p className="text-xl font-semibold tracking-tight tabular-nums sm:text-2xl">
                                    {stats.activeOutletsCount}
                                </p>
                                <p className="text-xs text-muted-foreground tabular-nums">
                                    {stats.outletsCount} total lokasi
                                </p>
                            </>
                        )}
                    </div>
                </section>

                <div className="grid gap-6 lg:grid-cols-12">
                    <div className="space-y-6 lg:col-span-7">
                        {hasPermission(permissions, 'sales.view') && (
                            <section className="rounded-lg border border-border bg-card">
                                <div className="flex items-center justify-between border-b border-border px-5 py-4">
                                    <div>
                                        <h2 className="text-sm font-semibold text-foreground">
                                            Penjualan terbaru
                                        </h2>
                                        <p className="text-xs text-muted-foreground">
                                            Transaksi kasir terbaru yang selesai
                                            di {business.name}.
                                        </p>
                                    </div>
                                    <Link
                                        href={salesIndex.url()}
                                        className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                                    >
                                        Lihat semua
                                        <ArrowRight className="size-3" />
                                    </Link>
                                </div>
                                {recentSales.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center px-5 py-10 text-center">
                                        <Receipt className="mb-2 size-5 text-muted-foreground/60" />
                                        <p className="text-sm font-medium text-foreground">
                                            Belum ada penjualan
                                        </p>
                                        <p className="mt-0.5 text-xs text-muted-foreground">
                                            Buka halaman Kasir (POS) untuk
                                            mencatat transaksi pertama Anda.
                                        </p>
                                        {hasPermission(
                                            permissions,
                                            'pos.operate',
                                        ) && (
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                className="mt-4"
                                                asChild
                                            >
                                                <Link href={posIndex.url()}>
                                                    Buka Kasir
                                                </Link>
                                            </Button>
                                        )}
                                    </div>
                                ) : (
                                    <ul className="divide-y divide-border">
                                        {recentSales.map((sale) => (
                                            <li key={sale.id}>
                                                <Link
                                                    href={showSale.url({
                                                        sale: sale.id,
                                                    })}
                                                    className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-muted/40"
                                                >
                                                    <div className="min-w-0">
                                                        <p className="truncate font-mono text-xs font-medium text-foreground">
                                                            {sale.invoiceNumber}
                                                        </p>
                                                        <p className="truncate text-xs text-muted-foreground">
                                                            {sale.customerName}{' '}
                                                            · {sale.outletName}{' '}
                                                            ·{' '}
                                                            {
                                                                sale.paymentMethodLabel
                                                            }
                                                        </p>
                                                    </div>
                                                    <span className="shrink-0 text-sm font-semibold text-foreground tabular-nums">
                                                        {formatCurrency(
                                                            sale.grandTotal,
                                                            business.currency,
                                                        )}
                                                    </span>
                                                </Link>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </section>
                        )}

                        <section className="rounded-lg border border-border bg-card">
                            <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
                                <div>
                                    <h2 className="text-sm font-semibold text-foreground">
                                        Daftar persiapan ruang kerja
                                    </h2>
                                    <p className="text-xs text-muted-foreground">
                                        Langkah penting untuk menyiapkan
                                        operasional harian bisnis Anda.
                                    </p>
                                </div>
                                <span className="text-xs font-medium text-muted-foreground tabular-nums">
                                    {completedSteps}/{checklist.length}
                                </span>
                            </div>
                            <div className="h-1 w-full bg-muted">
                                <div
                                    className="h-full bg-primary transition-all"
                                    style={{ width: `${completionPct}%` }}
                                />
                            </div>
                            <ul className="divide-y divide-border">
                                {checklist.map((item) => (
                                    <li key={item.id}>
                                        <Link
                                            href={item.href}
                                            className="flex items-start gap-3 px-5 py-3 transition-colors hover:bg-muted/40"
                                        >
                                            {item.completed ? (
                                                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                            ) : (
                                                <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground/70" />
                                            )}
                                            <div className="min-w-0 flex-1">
                                                <p
                                                    className={
                                                        item.completed
                                                            ? 'text-sm font-medium text-muted-foreground line-through decoration-muted-foreground/40'
                                                            : 'text-sm font-medium text-foreground'
                                                    }
                                                >
                                                    {item.title}
                                                </p>
                                                <p className="text-xs text-muted-foreground">
                                                    {item.description}
                                                </p>
                                            </div>
                                            <ArrowUpRight className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    </div>

                    <div className="space-y-6 lg:col-span-5">
                        <section className="rounded-lg border border-border bg-card">
                            <div className="flex items-center justify-between border-b border-border px-5 py-4">
                                <h2 className="text-sm font-semibold text-foreground">
                                    Outlet
                                </h2>
                                {hasPermission(permissions, 'outlets.view') && (
                                    <Link
                                        href={outletsIndex.url()}
                                        className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                                    >
                                        Kelola
                                        <ArrowRight className="size-3" />
                                    </Link>
                                )}
                            </div>
                            <ul className="divide-y divide-border">
                                {recentOutlets.map((outlet) => (
                                    <li
                                        key={outlet.id}
                                        className="flex items-center justify-between gap-3 px-5 py-3"
                                    >
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2">
                                                <p className="truncate text-sm font-medium text-foreground">
                                                    {outlet.name}
                                                </p>
                                                {outlet.isPrimary && (
                                                    <Badge
                                                        variant="secondary"
                                                        className="px-1.5 py-0 text-[10px]"
                                                    >
                                                        Utama
                                                    </Badge>
                                                )}
                                            </div>
                                            <p className="truncate text-xs text-muted-foreground">
                                                <span className="font-mono">
                                                    {outlet.code}
                                                </span>
                                                {outlet.city
                                                    ? ` · ${outlet.city}`
                                                    : ''}
                                            </p>
                                        </div>
                                        <StatusBadge active={outlet.isActive} />
                                    </li>
                                ))}
                            </ul>
                        </section>

                        {hasPermission(permissions, 'team.view') && (
                            <section className="rounded-lg border border-border bg-card">
                                <div className="flex items-center justify-between border-b border-border px-5 py-4">
                                    <h2 className="text-sm font-semibold text-foreground">
                                        Tim
                                    </h2>
                                    <Link
                                        href={teamIndex.url()}
                                        className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                                    >
                                        Kelola
                                        <ArrowRight className="size-3" />
                                    </Link>
                                </div>
                                <ul className="divide-y divide-border">
                                    {recentMembers.map((member) => (
                                        <li
                                            key={member.id}
                                            className="flex items-center justify-between gap-3 px-5 py-3"
                                        >
                                            <div className="min-w-0">
                                                <p className="truncate text-sm font-medium text-foreground">
                                                    {member.name}
                                                </p>
                                                <p className="truncate text-xs text-muted-foreground">
                                                    {member.email}
                                                </p>
                                            </div>
                                            <RoleBadge
                                                role={member.role}
                                                label={member.roleLabel}
                                            />
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        )}
                    </div>
                </div>
            </div>
        </>
    );
}

Dashboard.layout = {
    breadcrumbs: [
        {
            title: 'Dashboard',
            href: dashboard(),
        },
    ],
};
