import { Link, usePage } from '@inertiajs/react';
import AppLogoIcon from '@/components/app-logo-icon';
import { home } from '@/routes';
import type { AuthLayoutProps } from '@/types';

export default function AuthSimpleLayout({
    children,
    title,
    description,
}: AuthLayoutProps) {
    const { name } = usePage().props;

    return (
        <div className="flex min-h-svh flex-col items-center justify-center bg-background px-4 py-10 sm:px-6">
            <div className="w-full max-w-sm space-y-6">
                <div className="flex flex-col items-center gap-3 text-center">
                    <Link
                        href={home()}
                        className="inline-flex items-center gap-2.5 font-medium"
                    >
                        <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                            <AppLogoIcon className="size-5" />
                        </div>
                        <span className="text-base font-semibold tracking-tight text-foreground">
                            {name || 'UHuy POS'}
                        </span>
                    </Link>

                    <div className="space-y-1">
                        <h1 className="text-xl font-semibold tracking-tight text-foreground">
                            {title}
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            {description}
                        </p>
                    </div>
                </div>

                <div className="rounded-xl border border-border bg-card p-6 shadow-xs">
                    {children}
                </div>

                <p className="text-center text-xs text-muted-foreground">
                    Satu platform. Setiap bisnis.
                </p>
            </div>
        </div>
    );
}
