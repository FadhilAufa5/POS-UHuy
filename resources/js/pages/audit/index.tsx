import { Head, router } from '@inertiajs/react';
import { ClipboardList, Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { index as auditLogsIndex } from '@/actions/App/Http/Controllers/AuditLogController';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { Pagination } from '@/components/pagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { dashboard } from '@/routes';
import type { PaginatedResponse } from '@/types';

type AuditLogRow = {
    id: number;
    actor_name: string;
    action: string;
    entity_type: string | null;
    entity_id: number | null;
    description: string;
    old_values: Record<string, unknown> | null;
    new_values: Record<string, unknown> | null;
    ip_address: string | null;
    created_at: string | null;
};

type Props = {
    logs: PaginatedResponse<AuditLogRow>;
    filters: {
        search: string;
        action: string;
    };
    actionGroups: { value: string; label: string }[];
    businessName: string;
};

export default function AuditLogsIndex({
    logs,
    filters,
    actionGroups,
    businessName,
}: Props) {
    const [searchValue, setSearchValue] = useState(filters.search);
    const [selectedLog, setSelectedLog] = useState<AuditLogRow | null>(null);

    const applyFilters = (next: { search?: string; action?: string }) => {
        const search = (next.search ?? searchValue).trim();
        const action = next.action ?? filters.action;

        router.get(
            auditLogsIndex.url(),
            {
                ...(search ? { search } : {}),
                ...(action !== 'all' ? { action } : {}),
            },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    const handleSearch = (event: FormEvent) => {
        event.preventDefault();
        applyFilters({ search: searchValue });
    };

    return (
        <>
            <Head title="Log Audit" />
            <div className="flex flex-1 flex-col gap-6 px-4 py-6 md:px-6">
                <PageHeader
                    title="Log Audit"
                    description={`Jejak perubahan permanen untuk operasi penting di ${businessName}.`}
                />

                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <Select
                        value={filters.action}
                        onValueChange={(value) =>
                            applyFilters({ action: value })
                        }
                    >
                        <SelectTrigger className="h-9 w-48 bg-card">
                            <SelectValue placeholder="Semua aktivitas" />
                        </SelectTrigger>
                        <SelectContent>
                            {actionGroups.map((group) => (
                                <SelectItem
                                    key={group.value}
                                    value={group.value}
                                >
                                    {group.label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>

                    <form
                        onSubmit={handleSearch}
                        className="flex w-full items-center gap-2 sm:w-auto"
                    >
                        <div className="relative flex-1 sm:w-64">
                            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                value={searchValue}
                                onChange={(event) =>
                                    setSearchValue(event.target.value)
                                }
                                placeholder="Cari pelaku, aksi, detail..."
                                className="h-9 pl-8 text-sm"
                            />
                        </div>
                        <Button type="submit" variant="outline" size="sm">
                            Cari
                        </Button>
                    </form>
                </div>

                <div className="overflow-hidden rounded-lg border border-border bg-card">
                    {logs.data.length === 0 ? (
                        <EmptyState
                            icon={ClipboardList}
                            title="Belum ada aktivitas audit"
                            description="Tindakan penting seperti perubahan tim, penyesuaian stok, transaksi, dan pengaturan dicatat otomatis di sini."
                            className="rounded-none border-0"
                        />
                    ) : (
                        <>
                            <Table>
                                <TableHeader>
                                    <TableRow className="hover:bg-transparent">
                                        <TableHead>Aktivitas</TableHead>
                                        <TableHead className="hidden md:table-cell">
                                            Pelaku
                                        </TableHead>
                                        <TableHead>Detail</TableHead>
                                        <TableHead className="hidden lg:table-cell">
                                            IP
                                        </TableHead>
                                        <TableHead className="hidden sm:table-cell">
                                            Waktu
                                        </TableHead>
                                        <TableHead className="w-16 text-right">
                                            <span className="sr-only">
                                                Periksa
                                            </span>
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {logs.data.map((log) => (
                                        <TableRow key={log.id}>
                                            <TableCell>
                                                <Badge
                                                    variant="outline"
                                                    className="font-mono text-[11px]"
                                                >
                                                    {log.action}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="hidden text-sm text-foreground md:table-cell">
                                                {log.actor_name}
                                            </TableCell>
                                            <TableCell className="max-w-sm truncate text-sm text-muted-foreground">
                                                {log.description}
                                            </TableCell>
                                            <TableCell className="hidden font-mono text-xs text-muted-foreground lg:table-cell">
                                                {log.ip_address || '—'}
                                            </TableCell>
                                            <TableCell className="hidden text-xs whitespace-nowrap text-muted-foreground tabular-nums sm:table-cell">
                                                {log.created_at
                                                    ? new Date(
                                                          log.created_at,
                                                      ).toLocaleString('id-ID')
                                                    : '—'}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                {(log.old_values !== null ||
                                                    log.new_values !==
                                                        null) && (
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() =>
                                                            setSelectedLog(log)
                                                        }
                                                    >
                                                        Detail
                                                    </Button>
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                            <Pagination data={logs} />
                        </>
                    )}
                </div>
            </div>

            <Dialog
                open={selectedLog !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setSelectedLog(null);
                    }
                }}
            >
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle className="font-mono text-sm">
                            {selectedLog?.action}
                        </DialogTitle>
                        <DialogDescription>
                            {selectedLog?.description}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-3 text-xs">
                        {selectedLog?.old_values && (
                            <div className="space-y-1">
                                <p className="font-medium text-muted-foreground">
                                    Nilai sebelumnya
                                </p>
                                <pre className="overflow-x-auto rounded-md border border-border bg-muted/40 p-3 font-mono text-[11px]">
                                    {JSON.stringify(
                                        selectedLog.old_values,
                                        null,
                                        2,
                                    )}
                                </pre>
                            </div>
                        )}
                        {selectedLog?.new_values && (
                            <div className="space-y-1">
                                <p className="font-medium text-muted-foreground">
                                    Nilai baru
                                </p>
                                <pre className="overflow-x-auto rounded-md border border-border bg-muted/40 p-3 font-mono text-[11px]">
                                    {JSON.stringify(
                                        selectedLog.new_values,
                                        null,
                                        2,
                                    )}
                                </pre>
                            </div>
                        )}
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}

AuditLogsIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Log Audit', href: auditLogsIndex.url() },
    ],
};
