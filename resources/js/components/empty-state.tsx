import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type EmptyStateProps = {
    icon: LucideIcon;
    title: string;
    description: string;
    action?: ReactNode;
    className?: string;
};

export function EmptyState({
    icon: Icon,
    title,
    description,
    action,
    className,
}: EmptyStateProps) {
    return (
        <div
            className={cn(
                'flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-card px-6 py-12 text-center',
                className,
            )}
        >
            <div className="mb-3 flex size-10 items-center justify-center rounded-lg border border-border bg-muted/60 text-muted-foreground">
                <Icon className="size-5" aria-hidden="true" />
            </div>
            <h3 className="text-sm font-medium text-foreground">{title}</h3>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                {description}
            </p>
            {action && (
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                    {action}
                </div>
            )}
        </div>
    );
}
