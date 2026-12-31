import { Link, usePage } from '@inertiajs/react';
import type { PropsWithChildren } from 'react';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { hasPermission } from '@/lib/permissions';
import { cn, toUrl } from '@/lib/utils';
import { edit as editAppearance } from '@/routes/appearance';
import { show as showBilling } from '@/routes/billing';
import { edit as editBusiness } from '@/routes/business';
import { edit } from '@/routes/profile';
import { edit as editSecurity } from '@/routes/security';
import type { NavItem } from '@/types';

export default function SettingsLayout({ children }: PropsWithChildren) {
    const { isCurrentOrParentUrl } = useCurrentUrl();
    const { tenant } = usePage().props;

    const sidebarNavItems: NavItem[] = [
        {
            title: 'Profil',
            href: edit(),
            icon: null,
        },
        {
            title: 'Keamanan',
            href: editSecurity(),
            icon: null,
        },
        {
            title: 'Tampilan',
            href: editAppearance(),
            icon: null,
        },
    ];

    if (
        tenant?.business?.onboardingCompleted &&
        hasPermission(tenant.permissions, 'billing.view')
    ) {
        sidebarNavItems.unshift({
            title: 'Paket & Kuota',
            href: showBilling(),
            icon: null,
        });
    }
    if (
        tenant?.business?.onboardingCompleted &&
        hasPermission(tenant.permissions, 'business.view')
    ) {
        sidebarNavItems.unshift({
            title: 'Bisnis',
            href: editBusiness(),
            icon: null,
        });
    }

    return (
        <div className="flex flex-1 flex-col gap-6 px-4 py-6 md:px-6">
            <PageHeader
                title="Pengaturan"
                description="Kelola profil bisnis, detail akun, dan preferensi Anda."
            />

            <div className="flex flex-col gap-6 lg:flex-row lg:gap-10">
                <aside className="w-full shrink-0 lg:w-48">
                    <nav
                        className="flex flex-row gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0"
                        aria-label="Pengaturan"
                    >
                        {sidebarNavItems.map((item, index) => (
                            <Button
                                key={`${toUrl(item.href)}-${index}`}
                                size="sm"
                                variant="ghost"
                                asChild
                                className={cn(
                                    'shrink-0 justify-start lg:w-full',
                                    {
                                        'bg-muted font-medium text-foreground':
                                            isCurrentOrParentUrl(item.href),
                                        'text-muted-foreground':
                                            !isCurrentOrParentUrl(item.href),
                                    },
                                )}
                            >
                                <Link href={item.href}>
                                    {item.icon && (
                                        <item.icon className="size-4" />
                                    )}
                                    {item.title}
                                </Link>
                            </Button>
                        ))}
                    </nav>
                </aside>

                <Separator className="lg:hidden" />

                <div className="min-w-0 flex-1">
                    <section className="max-w-2xl space-y-10">
                        {children}
                    </section>
                </div>
            </div>
        </div>
    );
}
