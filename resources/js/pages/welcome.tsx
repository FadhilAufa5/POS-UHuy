import { Head, Link, usePage } from '@inertiajs/react';
import {
    ArrowRight,
    Building2,
    Check,
    ShieldCheck,
    Store,
    Users,
} from 'lucide-react';
import AppLogoIcon from '@/components/app-logo-icon';
import { Button } from '@/components/ui/button';
import { dashboard, login, register } from '@/routes';

const pillars = [
    {
        icon: Building2,
        title: 'Multi-business by design',
        description:
            'Run multiple brands or stores under one account with strict tenant isolation on every record.',
    },
    {
        icon: Store,
        title: 'Multi-outlet ready',
        description:
            'Organize locations, branch codes, and your primary flagship store from day one.',
    },
    {
        icon: Users,
        title: 'Role-based team access',
        description:
            'Give Owners, Managers, Cashiers, and Staff exactly the permissions they need.',
    },
];

const roadmap = [
    'Workspace & responsive shell',
    'Auth, verification & guided onboarding',
    'Shared-DB multi-tenancy & RBAC',
    'Products & catalog (next)',
    'Inventory & stock transfers (next)',
    'POS register & customer tracking (next)',
];

export default function Welcome() {
    const { auth, name } = usePage().props;

    return (
        <>
            <Head title="UHuy POS — One platform. Every business." />
            <div className="flex min-h-svh flex-col bg-background text-foreground">
                <header className="sticky top-0 z-20 border-b border-border/80 bg-background/90 backdrop-blur-sm">
                    <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
                        <Link
                            href="/"
                            className="inline-flex items-center gap-2.5"
                        >
                            <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                                <AppLogoIcon className="size-4.5" />
                            </div>
                            <span className="text-sm font-semibold tracking-tight">
                                {name || 'UHuy POS'}
                            </span>
                        </Link>

                        <nav className="flex items-center gap-2 sm:gap-3">
                            {auth.user ? (
                                <Button size="sm" asChild>
                                    <Link href={dashboard()}>
                                        Open dashboard
                                        <ArrowRight className="size-3.5" />
                                    </Link>
                                </Button>
                            ) : (
                                <>
                                    <Button variant="ghost" size="sm" asChild>
                                        <Link href={login()}>Log in</Link>
                                    </Button>
                                    <Button size="sm" asChild>
                                        <Link href={register()}>
                                            Get started
                                            <ArrowRight className="size-3.5" />
                                        </Link>
                                    </Button>
                                </>
                            )}
                        </nav>
                    </div>
                </header>

                <main className="flex-1">
                    <section className="mx-auto w-full max-w-6xl px-4 pt-16 pb-14 sm:px-6 sm:pt-24 sm:pb-20">
                        <div className="max-w-2xl space-y-6">
                            <p className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
                                <ShieldCheck className="size-3.5 text-foreground" />
                                One platform. Every business.
                            </p>
                            <h1 className="text-3xl font-semibold tracking-tight text-balance text-foreground sm:text-5xl sm:leading-[1.1]">
                                Simple, dependable operations for growing
                                businesses.
                            </h1>
                            <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                                UHuy POS helps retail stores and general
                                businesses manage outlets, teams, permissions,
                                and daily point-of-sale workflows from one calm,
                                secure workspace.
                            </p>
                            <div className="flex flex-wrap items-center gap-3 pt-1">
                                {auth.user ? (
                                    <Button size="lg" asChild>
                                        <Link href={dashboard()}>
                                            Go to workspace
                                            <ArrowRight className="size-4" />
                                        </Link>
                                    </Button>
                                ) : (
                                    <>
                                        <Button size="lg" asChild>
                                            <Link href={register()}>
                                                Create free workspace
                                                <ArrowRight className="size-4" />
                                            </Link>
                                        </Button>
                                        <Button
                                            size="lg"
                                            variant="outline"
                                            asChild
                                        >
                                            <Link href={login()}>
                                                Sign in to account
                                            </Link>
                                        </Button>
                                    </>
                                )}
                            </div>
                        </div>

                        <div className="mt-16 grid gap-8 border-t border-border pt-10 md:grid-cols-3">
                            {pillars.map((pillar) => (
                                <div key={pillar.title} className="space-y-2.5">
                                    <div className="flex size-9 items-center justify-center rounded-lg border border-border bg-card text-foreground">
                                        <pillar.icon className="size-4" />
                                    </div>
                                    <h2 className="text-sm font-semibold text-foreground">
                                        {pillar.title}
                                    </h2>
                                    <p className="text-sm leading-relaxed text-muted-foreground">
                                        {pillar.description}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </section>

                    <section className="border-t border-border bg-card">
                        <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-14 sm:px-6 md:grid-cols-12 md:items-start">
                            <div className="space-y-2 md:col-span-5">
                                <h2 className="text-lg font-semibold tracking-tight text-foreground">
                                    Built on a solid multi-tenant foundation
                                </h2>
                                <p className="text-sm leading-relaxed text-muted-foreground">
                                    Every business record is isolated on the
                                    backend, ready to expand smoothly from
                                    retail and general commerce into F&amp;B and
                                    service workflows.
                                </p>
                            </div>
                            <ul className="grid gap-3 sm:grid-cols-2 md:col-span-7">
                                {roadmap.map((item) => {
                                    const isNext = item.endsWith('(next)');

                                    return (
                                        <li
                                            key={item}
                                            className="flex items-center gap-2.5 border-b border-border/70 pb-3 text-sm"
                                        >
                                            <span
                                                className={
                                                    isNext
                                                        ? 'flex size-5 shrink-0 items-center justify-center rounded-full border border-border text-[10px] text-muted-foreground'
                                                        : 'flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground'
                                                }
                                            >
                                                {!isNext ? (
                                                    <Check className="size-3" />
                                                ) : (
                                                    '·'
                                                )}
                                            </span>
                                            <span
                                                className={
                                                    isNext
                                                        ? 'text-muted-foreground'
                                                        : 'text-foreground'
                                                }
                                            >
                                                {item}
                                            </span>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    </section>
                </main>

                <footer className="border-t border-border bg-background">
                    <div className="mx-auto flex w-full max-w-6xl flex-col items-start justify-between gap-2 px-4 py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:px-6">
                        <span>
                            &copy; {new Date().getFullYear()}{' '}
                            {name || 'UHuy POS'}. All rights reserved.
                        </span>
                        <span>One platform. Every business.</span>
                    </div>
                </footer>
            </div>
        </>
    );
}
