import { usePage } from '@inertiajs/react';

import AppLogoIcon from '@/components/app-logo-icon';

export default function AppLogo({
    showTagline = false,
}: {
    showTagline?: boolean;
}) {
    const { name } = usePage().props;

    return (
        <div className="flex items-center gap-2.5">
            <div className="flex aspect-square size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <AppLogoIcon className="size-4.5" />
            </div>
            <div className="grid min-w-0 flex-1 text-left leading-tight">
                <span className="truncate text-sm font-semibold tracking-tight text-foreground">
                    {name || 'UHuy POS'}
                </span>
                {showTagline && (
                    <span className="truncate text-[11px] text-muted-foreground">
                        One platform. Every business.
                    </span>
                )}
            </div>
        </div>
    );
}
