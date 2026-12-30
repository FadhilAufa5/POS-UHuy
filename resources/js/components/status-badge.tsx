import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { BusinessRoleValue, MembershipStatusValue } from '@/types';

const roleStyles: Record<BusinessRoleValue, string> = {
    owner: 'border-primary/20 bg-primary text-primary-foreground',
    manager: 'border-border bg-secondary text-secondary-foreground font-medium',
    cashier: 'border-border bg-card text-foreground',
    staff: 'border-border bg-muted/60 text-muted-foreground',
};

export function RoleBadge({
    role,
    label,
    className,
}: {
    role: BusinessRoleValue;
    label: string;
    className?: string;
}) {
    return (
        <Badge
            variant="outline"
            className={cn(
                'rounded-full px-2.5 py-0.5 text-[11px] font-medium',
                roleStyles[role],
                className,
            )}
        >
            {label}
        </Badge>
    );
}

export function StatusBadge({
    active,
    activeLabel = 'Active',
    inactiveLabel = 'Inactive',
    className,
}: {
    active: boolean;
    activeLabel?: string;
    inactiveLabel?: string;
    className?: string;
}) {
    return (
        <span
            className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap',
                active
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300'
                    : 'border-border bg-muted/60 text-muted-foreground',
                className,
            )}
        >
            <span
                className={cn(
                    'size-1.5 rounded-full',
                    active
                        ? 'bg-emerald-600 dark:bg-emerald-400'
                        : 'bg-muted-foreground/60',
                )}
            />
            {active ? activeLabel : inactiveLabel}
        </span>
    );
}

export function MembershipStatusBadge({
    status,
    label,
}: {
    status: MembershipStatusValue;
    label: string;
}) {
    return (
        <StatusBadge
            active={status === 'active'}
            activeLabel={label}
            inactiveLabel={label}
        />
    );
}
