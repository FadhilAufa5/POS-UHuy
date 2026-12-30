import { Skeleton } from '@/components/ui/skeleton';

export function PageHeaderSkeleton() {
    return (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-2">
                <Skeleton className="h-6 w-44" />
                <Skeleton className="h-4 w-72 max-w-full" />
            </div>
            <Skeleton className="h-9 w-28" />
        </div>
    );
}

export function StatsStripSkeleton({ count = 4 }: { count?: number }) {
    return (
        <div className="grid grid-cols-2 divide-y divide-border rounded-lg border border-border bg-card lg:grid-cols-4 lg:divide-x lg:divide-y-0">
            {Array.from({ length: count }).map((_, index) => (
                <div key={index} className="space-y-2 p-4">
                    <Skeleton className="h-3.5 w-20" />
                    <Skeleton className="h-7 w-14" />
                </div>
            ))}
        </div>
    );
}

export function TableRowsSkeleton({
    rows = 5,
    columns = 4,
}: {
    rows?: number;
    columns?: number;
}) {
    return (
        <div className="divide-y divide-border">
            {Array.from({ length: rows }).map((_, rowIndex) => (
                <div
                    key={rowIndex}
                    className="grid items-center gap-4 px-4 py-3.5"
                    style={{
                        gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
                    }}
                >
                    {Array.from({ length: columns }).map((__, colIndex) => (
                        <Skeleton
                            key={colIndex}
                            className={
                                colIndex === 0 ? 'h-4 w-3/4' : 'h-4 w-1/2'
                            }
                        />
                    ))}
                </div>
            ))}
        </div>
    );
}

export function ListRowsSkeleton({ rows = 4 }: { rows?: number }) {
    return (
        <div className="divide-y divide-border">
            {Array.from({ length: rows }).map((_, index) => (
                <div key={index} className="flex items-center gap-3 px-4 py-3">
                    <Skeleton className="size-8 shrink-0 rounded-full" />
                    <div className="min-w-0 flex-1 space-y-1.5">
                        <Skeleton className="h-4 w-40 max-w-full" />
                        <Skeleton className="h-3 w-56 max-w-full" />
                    </div>
                    <Skeleton className="h-5 w-16 shrink-0 rounded-full" />
                </div>
            ))}
        </div>
    );
}
