import { Head } from '@inertiajs/react';
import { Check } from 'lucide-react';
import Heading from '@/components/heading';
import { Badge } from '@/components/ui/badge';
import { formatCurrency } from '@/lib/currency';
import { cn } from '@/lib/utils';
import { show as showBilling } from '@/routes/billing';

type PlanItem = {
    id: number;
    code: string;
    name: string;
    description: string;
    price_monthly: number;
    currency: string;
    max_outlets: number | null;
    max_members: number | null;
    max_products: number | null;
    features: string[];
    is_current: boolean;
};

type Props = {
    businessName: string;
    subscription: {
        plan_code: string;
        plan_name: string;
        price_monthly: number;
        currency: string;
        status: string;
        status_label: string;
        grants_access: boolean;
        trial_ends_at: string | null;
        current_period_ends_at: string | null;
        limits: {
            outlets: number | null;
            members: number | null;
            products: number | null;
        };
    } | null;
    usage: {
        outlets: number;
        members: number;
        products: number;
    };
    plans: PlanItem[];
};

function UsageRow({
    label,
    used,
    limit,
}: {
    label: string;
    used: number;
    limit: number | null;
}) {
    const pct =
        limit && limit > 0
            ? Math.min(100, Math.round((used / limit) * 100))
            : 0;

    return (
        <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-foreground">{label}</span>
                <span className="text-muted-foreground tabular-nums">
                    {used} / {limit === null ? 'Tanpa batas' : limit}
                </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                    className={cn(
                        'h-full rounded-full transition-all',
                        limit !== null && used >= limit
                            ? 'bg-destructive'
                            : 'bg-primary',
                    )}
                    style={{ width: limit === null ? '12%' : `${pct}%` }}
                />
            </div>
        </div>
    );
}

export default function BillingSettings({
    businessName,
    subscription,
    usage,
    plans,
}: Props) {
    return (
        <>
            <Head title="Paket & Kuota" />

            <div className="space-y-8">
                <Heading
                    variant="small"
                    title="Paket & kuota"
                    description={`Status langganan saat ini dan batas penggunaan sumber daya untuk ${businessName}. Integrasi payment gateway dapat dihubungkan langsung ke model langganan ini.`}
                />

                {subscription ? (
                    <section className="space-y-5 rounded-lg border border-border bg-card p-5">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                                <div className="flex items-center gap-2">
                                    <h2 className="text-base font-semibold text-foreground">
                                        Paket {subscription.plan_name}
                                    </h2>
                                    <Badge
                                        variant={
                                            subscription.grants_access
                                                ? 'secondary'
                                                : 'destructive'
                                        }
                                    >
                                        {subscription.status_label}
                                    </Badge>
                                </div>
                                <p className="mt-0.5 text-xs text-muted-foreground">
                                    {subscription.trial_ends_at &&
                                    subscription.status === 'trialing'
                                        ? `Masa uji coba berakhir ${new Date(subscription.trial_ends_at).toLocaleDateString('id-ID')}`
                                        : subscription.current_period_ends_at
                                          ? `Periode saat ini berakhir ${new Date(subscription.current_period_ends_at).toLocaleDateString('id-ID')}`
                                          : 'Langganan ruang kerja aktif'}
                                </p>
                            </div>
                            <p className="text-sm font-semibold tabular-nums">
                                {formatCurrency(
                                    subscription.price_monthly,
                                    subscription.currency,
                                )}
                                <span className="text-xs font-normal text-muted-foreground">
                                    /bln
                                </span>
                            </p>
                        </div>

                        <div className="grid gap-4 border-t border-border pt-4 sm:grid-cols-3">
                            <UsageRow
                                label="Outlet"
                                used={usage.outlets}
                                limit={subscription.limits.outlets}
                            />
                            <UsageRow
                                label="Anggota aktif"
                                used={usage.members}
                                limit={subscription.limits.members}
                            />
                            <UsageRow
                                label="Produk aktif"
                                used={usage.products}
                                limit={subscription.limits.products}
                            />
                        </div>
                    </section>
                ) : (
                    <section className="rounded-lg border border-dashed border-border bg-card p-5 text-sm text-muted-foreground">
                        Belum ada data langganan yang ditetapkan. Jalankan{' '}
                        <code className="font-mono text-xs text-foreground">
                            php artisan db:seed
                        </code>{' '}
                        untuk mengaktifkan uji coba paket Starter bawaan.
                    </section>
                )}

                <section className="space-y-3">
                    <h2 className="text-sm font-semibold text-foreground">
                        Pilihan paket
                    </h2>
                    <div className="grid gap-4 md:grid-cols-3">
                        {plans.map((plan) => (
                            <div
                                key={plan.id}
                                className={cn(
                                    'flex flex-col justify-between gap-4 rounded-lg border bg-card p-4',
                                    plan.is_current
                                        ? 'border-primary ring-1 ring-primary'
                                        : 'border-border',
                                )}
                            >
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between gap-2">
                                        <h3 className="text-sm font-semibold text-foreground">
                                            {plan.name}
                                        </h3>
                                        {plan.is_current && (
                                            <Badge variant="default">
                                                Aktif
                                            </Badge>
                                        )}
                                    </div>
                                    <p className="text-lg font-semibold tabular-nums">
                                        {formatCurrency(
                                            plan.price_monthly,
                                            plan.currency,
                                        )}
                                        <span className="text-xs font-normal text-muted-foreground">
                                            /bln
                                        </span>
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                        {plan.description}
                                    </p>
                                </div>

                                <ul className="space-y-1.5 border-t border-border pt-3 text-xs text-muted-foreground">
                                    <li className="flex items-center gap-2">
                                        <Check className="size-3.5 text-foreground" />
                                        {plan.max_outlets === null
                                            ? 'Outlet tanpa batas'
                                            : `Hingga ${plan.max_outlets} outlet`}
                                    </li>
                                    <li className="flex items-center gap-2">
                                        <Check className="size-3.5 text-foreground" />
                                        {plan.max_members === null
                                            ? 'Anggota tim tanpa batas'
                                            : `Hingga ${plan.max_members} anggota`}
                                    </li>
                                    <li className="flex items-center gap-2">
                                        <Check className="size-3.5 text-foreground" />
                                        {plan.max_products === null
                                            ? 'Produk tanpa batas'
                                            : `Hingga ${plan.max_products} produk`}
                                    </li>
                                </ul>
                            </div>
                        ))}
                    </div>
                </section>
            </div>
        </>
    );
}

BillingSettings.layout = {
    breadcrumbs: [{ title: 'Paket & Kuota', href: showBilling() }],
};
