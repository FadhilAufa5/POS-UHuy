import { Link } from '@inertiajs/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { PaginatedResponse } from '@/types';

export function Pagination<T>({ data }: { data: PaginatedResponse<T> }) {
    if (data.total === 0) {
        return null;
    }

    return (
        <div className="flex flex-col gap-3 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted-foreground tabular-nums">
                Menampilkan{' '}
                <span className="font-medium text-foreground">{data.from}</span>
                –<span className="font-medium text-foreground">{data.to}</span>{' '}
                dari{' '}
                <span className="font-medium text-foreground">
                    {data.total}
                </span>
            </p>
            {data.last_page > 1 && (
                <div className="flex items-center gap-2">
                    <Button
                        variant="outline"
                        size="sm"
                        disabled={!data.prev_page_url}
                        asChild={Boolean(data.prev_page_url)}
                    >
                        {data.prev_page_url ? (
                            <Link
                                href={data.prev_page_url}
                                preserveState
                                preserveScroll
                            >
                                <ChevronLeft className="size-3.5" />
                                Sebelumnya
                            </Link>
                        ) : (
                            <span>
                                <ChevronLeft className="size-3.5" />
                                Sebelumnya
                            </span>
                        )}
                    </Button>
                    <span className="px-1 text-xs text-muted-foreground tabular-nums">
                        {data.current_page} / {data.last_page}
                    </span>
                    <Button
                        variant="outline"
                        size="sm"
                        disabled={!data.next_page_url}
                        asChild={Boolean(data.next_page_url)}
                    >
                        {data.next_page_url ? (
                            <Link
                                href={data.next_page_url}
                                preserveState
                                preserveScroll
                            >
                                Berikutnya
                                <ChevronRight className="size-3.5" />
                            </Link>
                        ) : (
                            <span>
                                Berikutnya
                                <ChevronRight className="size-3.5" />
                            </span>
                        )}
                    </Button>
                </div>
            )}
        </div>
    );
}
