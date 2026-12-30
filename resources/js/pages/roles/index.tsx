import { Head } from '@inertiajs/react';
import { Check, Minus } from 'lucide-react';
import { Fragment } from 'react';
import { index as rolesIndex } from '@/actions/App/Http/Controllers/RoleController';
import { PageHeader } from '@/components/page-header';
import { RoleBadge } from '@/components/status-badge';
import { Badge } from '@/components/ui/badge';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { dashboard } from '@/routes';
import type { BusinessRoleValue } from '@/types';

type RoleSummary = {
    value: BusinessRoleValue;
    label: string;
    description: string;
    membersCount: number;
    permissionsCount: number;
};

type PermissionGroup = {
    group: string;
    permissions: {
        value: string;
        label: string;
        description: string;
        active: boolean;
        roles: Record<BusinessRoleValue, boolean>;
    }[];
};

type Props = {
    roles: RoleSummary[];
    permissionGroups: PermissionGroup[];
    currentRole: BusinessRoleValue | null;
    businessName: string;
};

export default function RolesIndex({
    roles,
    permissionGroups,
    currentRole,
    businessName,
}: Props) {
    return (
        <>
            <Head title="Roles & Access" />
            <div className="flex flex-1 flex-col gap-6 px-4 py-6 md:px-6">
                <PageHeader
                    title="Roles & Access"
                    description={`Role-based permissions enforced on the backend for ${businessName}.`}
                />

                <section className="grid grid-cols-1 divide-y divide-border rounded-lg border border-border bg-card sm:grid-cols-2 sm:divide-x lg:grid-cols-4 lg:divide-y-0">
                    {roles.map((role) => {
                        const isMine = currentRole === role.value;

                        return (
                            <div
                                key={role.value}
                                className={cn(
                                    'flex flex-col justify-between gap-3 p-4 sm:p-5',
                                    isMine && 'bg-muted/35',
                                )}
                            >
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between gap-2">
                                        <RoleBadge
                                            role={role.value}
                                            label={role.label}
                                        />
                                        {isMine && (
                                            <span className="text-[11px] font-medium text-muted-foreground">
                                                Your role
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-xs leading-relaxed text-muted-foreground">
                                        {role.description}
                                    </p>
                                </div>
                                <div className="flex items-center justify-between border-t border-border/70 pt-3 text-xs text-muted-foreground tabular-nums">
                                    <span>
                                        {role.membersCount}{' '}
                                        {role.membersCount === 1
                                            ? 'member'
                                            : 'members'}
                                    </span>
                                    <span>
                                        {role.permissionsCount} permissions
                                    </span>
                                </div>
                            </div>
                        );
                    })}
                </section>

                <section className="overflow-hidden rounded-lg border border-border bg-card">
                    <div className="border-b border-border px-5 py-4">
                        <h2 className="text-sm font-semibold text-foreground">
                            Permission matrix
                        </h2>
                        <p className="text-xs text-muted-foreground">
                            All permissions are checked via Laravel Gates and
                            Policies on every request. Planned permissions are
                            pre-configured for upcoming POS modules.
                        </p>
                    </div>
                    <Table>
                        <TableHeader>
                            <TableRow className="hover:bg-transparent">
                                <TableHead className="min-w-60">
                                    Permission
                                </TableHead>
                                {roles.map((role) => (
                                    <TableHead
                                        key={role.value}
                                        className="w-24 text-center"
                                    >
                                        {role.label}
                                    </TableHead>
                                ))}
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {permissionGroups.map((group) => (
                                <Fragment key={group.group}>
                                    <TableRow className="bg-muted/40 hover:bg-muted/40">
                                        <TableCell
                                            colSpan={roles.length + 1}
                                            className="py-2 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase"
                                        >
                                            {group.group}
                                        </TableCell>
                                    </TableRow>
                                    {group.permissions.map((permission) => (
                                        <TableRow key={permission.value}>
                                            <TableCell>
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="text-sm font-medium text-foreground">
                                                        {permission.label}
                                                    </span>
                                                    {!permission.active && (
                                                        <Badge
                                                            variant="secondary"
                                                            className="px-1.5 py-0 text-[10px]"
                                                        >
                                                            Planned
                                                        </Badge>
                                                    )}
                                                </div>
                                                <p className="text-xs text-muted-foreground">
                                                    {permission.description}
                                                </p>
                                            </TableCell>
                                            {roles.map((role) => {
                                                const allowed =
                                                    permission.roles[
                                                        role.value
                                                    ];

                                                return (
                                                    <TableCell
                                                        key={role.value}
                                                        className="text-center"
                                                    >
                                                        {allowed ? (
                                                            <span
                                                                className="inline-flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground"
                                                                aria-label={`${role.label} allowed`}
                                                            >
                                                                <Check className="size-3.5" />
                                                            </span>
                                                        ) : (
                                                            <span
                                                                className="inline-flex size-6 items-center justify-center text-muted-foreground/50"
                                                                aria-label={`${role.label} denied`}
                                                            >
                                                                <Minus className="size-3.5" />
                                                            </span>
                                                        )}
                                                    </TableCell>
                                                );
                                            })}
                                        </TableRow>
                                    ))}
                                </Fragment>
                            ))}
                        </TableBody>
                    </Table>
                </section>
            </div>
        </>
    );
}

RolesIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Roles & Access', href: rolesIndex.url() },
    ],
};
