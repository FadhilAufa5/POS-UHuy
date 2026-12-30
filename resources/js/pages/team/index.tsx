import { Head, router, useForm } from '@inertiajs/react';
import {
    MoreHorizontal,
    Pencil,
    Search,
    Trash2,
    UserPlus,
    Users,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
    destroy as destroyMember,
    index as teamIndex,
    store as storeMember,
    update as updateMember,
} from '@/actions/App/Http/Controllers/TeamMemberController';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { EmptyState } from '@/components/empty-state';
import InputError from '@/components/input-error';
import { TableRowsSkeleton } from '@/components/loading-skeletons';
import { PageHeader } from '@/components/page-header';
import { Pagination } from '@/components/pagination';
import PasswordInput from '@/components/password-input';
import { MembershipStatusBadge, RoleBadge } from '@/components/status-badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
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
import type {
    BusinessRoleValue,
    MembershipStatusValue,
    PaginatedResponse,
} from '@/types';

type MemberRecord = {
    id: number;
    user_id: number;
    name: string;
    email: string;
    email_verified: boolean;
    role: BusinessRoleValue;
    role_label: string;
    status: MembershipStatusValue;
    status_label: string;
    joined_at: string | null;
    is_self: boolean;
    can_update: boolean;
    can_delete: boolean;
};

type RoleOption = {
    value: BusinessRoleValue;
    label: string;
    description?: string;
};

type Props = {
    members: PaginatedResponse<MemberRecord>;
    filters: {
        search: string;
        role: string;
    };
    summary: {
        total: number;
        active: number;
        owners: number;
    };
    assignableRoles: RoleOption[];
    allRoles: RoleOption[];
    canManage: boolean;
    businessName: string;
};

export default function TeamIndex({
    members,
    filters,
    summary,
    assignableRoles,
    allRoles,
    canManage,
    businessName,
}: Props) {
    const [searchValue, setSearchValue] = useState(filters.search);
    const [isLoading, setIsLoading] = useState(false);
    const [addOpen, setAddOpen] = useState(false);
    const [editTarget, setEditTarget] = useState<MemberRecord | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<MemberRecord | null>(null);
    const [deleting, setDeleting] = useState(false);

    const defaultAssignableRole =
        assignableRoles[assignableRoles.length - 1]?.value ?? 'staff';

    const addForm = useForm({
        name: '',
        email: '',
        role: defaultAssignableRole,
        password: '',
        password_confirmation: '',
    });

    const editForm = useForm<{
        role: BusinessRoleValue;
        status: MembershipStatusValue;
    }>({
        role: 'staff',
        status: 'active',
    });

    const applyFilters = (next: { search?: string; role?: string }) => {
        const search = (next.search ?? searchValue).trim();
        const role = next.role ?? filters.role;

        router.get(
            teamIndex.url(),
            {
                ...(search ? { search } : {}),
                ...(role !== 'all' ? { role } : {}),
            },
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
                only: ['members', 'filters', 'summary'],
                onStart: () => setIsLoading(true),
                onFinish: () => setIsLoading(false),
            },
        );
    };

    const handleSearchSubmit = (event: FormEvent) => {
        event.preventDefault();
        applyFilters({ search: searchValue });
    };

    const openAddModal = () => {
        addForm.clearErrors();
        addForm.setData({
            name: '',
            email: '',
            role: defaultAssignableRole,
            password: '',
            password_confirmation: '',
        });
        setAddOpen(true);
    };

    const handleAddSubmit = (event: FormEvent) => {
        event.preventDefault();
        addForm.post(storeMember.url(), {
            preserveScroll: true,
            onSuccess: () => {
                setAddOpen(false);
                addForm.reset('password', 'password_confirmation');
            },
        });
    };

    const openEditModal = (member: MemberRecord) => {
        setEditTarget(member);
        editForm.clearErrors();
        editForm.setData({
            role: member.role,
            status: member.status,
        });
    };

    const handleEditSubmit = (event: FormEvent) => {
        event.preventDefault();
        if (!editTarget) {
            return;
        }

        editForm.patch(updateMember.url({ membership: editTarget.id }), {
            preserveScroll: true,
            onSuccess: () => setEditTarget(null),
        });
    };

    const handleDelete = () => {
        if (!deleteTarget) {
            return;
        }

        setDeleting(true);
        router.delete(destroyMember.url({ membership: deleteTarget.id }), {
            preserveScroll: true,
            onFinish: () => {
                setDeleting(false);
                setDeleteTarget(null);
            },
        });
    };

    const hasActiveFilter = filters.search !== '' || filters.role !== 'all';

    return (
        <>
            <Head title="Team" />
            <div className="flex flex-1 flex-col gap-6 px-4 py-6 md:px-6">
                <PageHeader
                    title="Team"
                    description={`Manage members, roles, and access status for ${businessName}.`}
                    actions={
                        canManage && assignableRoles.length > 0 ? (
                            <Button
                                size="sm"
                                onClick={openAddModal}
                                data-test="add-member-button"
                            >
                                <UserPlus className="size-4" />
                                Add member
                            </Button>
                        ) : undefined
                    }
                />

                <div className="grid grid-cols-3 divide-x divide-border rounded-lg border border-border bg-card">
                    <div className="p-4">
                        <p className="text-xs text-muted-foreground">
                            Total members
                        </p>
                        <p className="mt-0.5 text-xl font-semibold tabular-nums">
                            {summary.total}
                        </p>
                    </div>
                    <div className="p-4">
                        <p className="text-xs text-muted-foreground">Active</p>
                        <p className="mt-0.5 text-xl font-semibold tabular-nums">
                            {summary.active}
                        </p>
                    </div>
                    <div className="p-4">
                        <p className="text-xs text-muted-foreground">Owners</p>
                        <p className="mt-0.5 text-xl font-semibold tabular-nums">
                            {summary.owners}
                        </p>
                    </div>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap items-center gap-1 rounded-lg border border-border bg-card p-1">
                        <button
                            type="button"
                            onClick={() => applyFilters({ role: 'all' })}
                            className={cn(
                                'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                                filters.role === 'all'
                                    ? 'bg-primary text-primary-foreground'
                                    : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                            )}
                        >
                            All roles
                        </button>
                        {allRoles.map((role) => (
                            <button
                                key={role.value}
                                type="button"
                                onClick={() =>
                                    applyFilters({ role: role.value })
                                }
                                className={cn(
                                    'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                                    filters.role === role.value
                                        ? 'bg-primary text-primary-foreground'
                                        : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                                )}
                            >
                                {role.label}
                            </button>
                        ))}
                    </div>

                    <form
                        onSubmit={handleSearchSubmit}
                        className="flex w-full items-center gap-2 sm:w-auto"
                    >
                        <div className="relative flex-1 sm:w-64">
                            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                value={searchValue}
                                onChange={(event) =>
                                    setSearchValue(event.target.value)
                                }
                                placeholder="Search name or email..."
                                className="h-9 pl-8 text-sm"
                                aria-label="Search team members"
                            />
                        </div>
                        <Button type="submit" variant="outline" size="sm">
                            Search
                        </Button>
                    </form>
                </div>

                <div className="overflow-hidden rounded-lg border border-border bg-card">
                    {isLoading ? (
                        <TableRowsSkeleton rows={5} columns={5} />
                    ) : members.data.length === 0 ? (
                        <EmptyState
                            icon={Users}
                            title={
                                hasActiveFilter
                                    ? 'No matching team members'
                                    : 'No team members yet'
                            }
                            description={
                                hasActiveFilter
                                    ? 'Try clearing your search or selecting another role filter.'
                                    : 'Add managers, cashiers, or staff to collaborate in this workspace.'
                            }
                            className="rounded-none border-0"
                            action={
                                hasActiveFilter ? (
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => {
                                            setSearchValue('');
                                            applyFilters({
                                                search: '',
                                                role: 'all',
                                            });
                                        }}
                                    >
                                        Clear filters
                                    </Button>
                                ) : undefined
                            }
                        />
                    ) : (
                        <>
                            <Table>
                                <TableHeader>
                                    <TableRow className="hover:bg-transparent">
                                        <TableHead>Member</TableHead>
                                        <TableHead>Role</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead className="hidden md:table-cell">
                                            Joined
                                        </TableHead>
                                        {canManage && (
                                            <TableHead className="w-12 text-right">
                                                <span className="sr-only">
                                                    Actions
                                                </span>
                                            </TableHead>
                                        )}
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {members.data.map((member) => (
                                        <TableRow key={member.id}>
                                            <TableCell>
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-2">
                                                        <span className="truncate font-medium text-foreground">
                                                            {member.name}
                                                        </span>
                                                        {member.is_self && (
                                                            <span className="text-[11px] text-muted-foreground">
                                                                (You)
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="truncate text-xs text-muted-foreground">
                                                        {member.email}
                                                    </p>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <RoleBadge
                                                    role={member.role}
                                                    label={member.role_label}
                                                />
                                            </TableCell>
                                            <TableCell>
                                                <MembershipStatusBadge
                                                    status={member.status}
                                                    label={member.status_label}
                                                />
                                            </TableCell>
                                            <TableCell className="hidden text-xs text-muted-foreground tabular-nums md:table-cell">
                                                {member.joined_at
                                                    ? new Date(
                                                          member.joined_at,
                                                      ).toLocaleDateString()
                                                    : '—'}
                                            </TableCell>
                                            {canManage && (
                                                <TableCell className="text-right">
                                                    {(member.can_update ||
                                                        member.can_delete) && (
                                                        <DropdownMenu>
                                                            <DropdownMenuTrigger
                                                                asChild
                                                            >
                                                                <Button
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    className="size-8"
                                                                    aria-label={`Actions for ${member.name}`}
                                                                >
                                                                    <MoreHorizontal className="size-4" />
                                                                </Button>
                                                            </DropdownMenuTrigger>
                                                            <DropdownMenuContent align="end">
                                                                {member.can_update && (
                                                                    <DropdownMenuItem
                                                                        onClick={() =>
                                                                            openEditModal(
                                                                                member,
                                                                            )
                                                                        }
                                                                    >
                                                                        <Pencil className="size-3.5" />
                                                                        Edit
                                                                        role
                                                                        &amp;
                                                                        status
                                                                    </DropdownMenuItem>
                                                                )}
                                                                {member.can_delete && (
                                                                    <>
                                                                        <DropdownMenuSeparator />
                                                                        <DropdownMenuItem
                                                                            variant="destructive"
                                                                            onClick={() =>
                                                                                setDeleteTarget(
                                                                                    member,
                                                                                )
                                                                            }
                                                                        >
                                                                            <Trash2 className="size-3.5" />
                                                                            Remove
                                                                            from
                                                                            business
                                                                        </DropdownMenuItem>
                                                                    </>
                                                                )}
                                                            </DropdownMenuContent>
                                                        </DropdownMenu>
                                                    )}
                                                </TableCell>
                                            )}
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                            <Pagination data={members} />
                        </>
                    )}
                </div>
            </div>

            <Dialog open={addOpen} onOpenChange={setAddOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Add team member</DialogTitle>
                        <DialogDescription>
                            Create a new member account or link an existing UHuy
                            POS user by email. Existing accounts keep their own
                            password.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleAddSubmit} className="space-y-4">
                        <div className="grid gap-2">
                            <Label htmlFor="member-email">Email address</Label>
                            <Input
                                id="member-email"
                                type="email"
                                value={addForm.data.email}
                                onChange={(event) =>
                                    addForm.setData('email', event.target.value)
                                }
                                placeholder="colleague@business.com"
                                required
                            />
                            <InputError message={addForm.errors.email} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="member-name">
                                Full name{' '}
                                <span className="text-muted-foreground">
                                    (for new accounts)
                                </span>
                            </Label>
                            <Input
                                id="member-name"
                                value={addForm.data.name}
                                onChange={(event) =>
                                    addForm.setData('name', event.target.value)
                                }
                                placeholder="e.g. Andi Saputra"
                            />
                            <InputError message={addForm.errors.name} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="member-role">Role</Label>
                            <Select
                                value={addForm.data.role}
                                onValueChange={(value) =>
                                    addForm.setData(
                                        'role',
                                        value as BusinessRoleValue,
                                    )
                                }
                            >
                                <SelectTrigger
                                    id="member-role"
                                    className="w-full"
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {assignableRoles.map((role) => (
                                        <SelectItem
                                            key={role.value}
                                            value={role.value}
                                        >
                                            {role.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={addForm.errors.role} />
                        </div>

                        <div className="grid gap-3 rounded-lg border border-border bg-muted/30 p-3">
                            <p className="text-xs text-muted-foreground">
                                Initial password (required only if this email is
                                not registered yet)
                            </p>
                            <div className="grid gap-2">
                                <Label htmlFor="member-password">
                                    Password
                                </Label>
                                <PasswordInput
                                    id="member-password"
                                    value={addForm.data.password}
                                    onChange={(event) =>
                                        addForm.setData(
                                            'password',
                                            event.target.value,
                                        )
                                    }
                                    autoComplete="new-password"
                                />
                                <InputError message={addForm.errors.password} />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="member-password-confirm">
                                    Confirm password
                                </Label>
                                <PasswordInput
                                    id="member-password-confirm"
                                    value={addForm.data.password_confirmation}
                                    onChange={(event) =>
                                        addForm.setData(
                                            'password_confirmation',
                                            event.target.value,
                                        )
                                    }
                                    autoComplete="new-password"
                                />
                            </div>
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setAddOpen(false)}
                                disabled={addForm.processing}
                            >
                                Cancel
                            </Button>
                            <Button type="submit" disabled={addForm.processing}>
                                {addForm.processing && <Spinner />}
                                Add member
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog
                open={editTarget !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setEditTarget(null);
                    }
                }}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Edit member access</DialogTitle>
                        <DialogDescription>
                            {editTarget
                                ? `Update role and status for ${editTarget.name} (${editTarget.email}).`
                                : ''}
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleEditSubmit} className="space-y-4">
                        <div className="grid gap-2">
                            <Label htmlFor="edit-member-role">Role</Label>
                            <Select
                                value={editForm.data.role}
                                onValueChange={(value) =>
                                    editForm.setData(
                                        'role',
                                        value as BusinessRoleValue,
                                    )
                                }
                            >
                                <SelectTrigger
                                    id="edit-member-role"
                                    className="w-full"
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {assignableRoles.map((role) => (
                                        <SelectItem
                                            key={role.value}
                                            value={role.value}
                                        >
                                            {role.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={editForm.errors.role} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="edit-member-status">Status</Label>
                            <Select
                                value={editForm.data.status}
                                onValueChange={(value) =>
                                    editForm.setData(
                                        'status',
                                        value as MembershipStatusValue,
                                    )
                                }
                            >
                                <SelectTrigger
                                    id="edit-member-status"
                                    className="w-full"
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="active">
                                        Active
                                    </SelectItem>
                                    <SelectItem value="inactive">
                                        Inactive
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                            <InputError message={editForm.errors.status} />
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setEditTarget(null)}
                                disabled={editForm.processing}
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                disabled={editForm.processing}
                            >
                                {editForm.processing && <Spinner />}
                                Save changes
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <ConfirmDialog
                open={deleteTarget !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setDeleteTarget(null);
                    }
                }}
                title="Remove team member"
                description={
                    deleteTarget
                        ? `Remove ${deleteTarget.name} from ${businessName}? Their access to this business will be revoked immediately.`
                        : ''
                }
                confirmLabel="Remove member"
                variant="destructive"
                processing={deleting}
                onConfirm={handleDelete}
            />
        </>
    );
}

TeamIndex.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Team', href: teamIndex.url() },
    ],
};
