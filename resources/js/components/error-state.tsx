import { AlertCircle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type ErrorStateProps = {
    title?: string;
    description?: string;
    onRetry?: () => void;
    retryLabel?: string;
    className?: string;
};

export function ErrorState({
    title = 'Something went wrong',
    description = 'We could not load this section right now. Please try again.',
    onRetry,
    retryLabel = 'Try again',
    className,
}: ErrorStateProps) {
    return (
        <div
            role="alert"
            className={cn(
                'flex flex-col items-center justify-center rounded-lg border border-destructive/25 bg-card px-6 py-10 text-center',
                className,
            )}
        >
            <div className="mb-3 flex size-10 items-center justify-center rounded-lg bg-destructive/10 text-destructive-foreground">
                <AlertCircle className="size-5" aria-hidden="true" />
            </div>
            <h3 className="text-sm font-medium text-foreground">{title}</h3>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                {description}
            </p>
            {onRetry && (
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={onRetry}
                    className="mt-4"
                >
                    <RotateCcw className="size-3.5" />
                    {retryLabel}
                </Button>
            )}
        </div>
    );
}
