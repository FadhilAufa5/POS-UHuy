import { Link, router, usePage } from '@inertiajs/react';
import { Building2, Check, ChevronsUpDown, Plus, Store } from 'lucide-react';
import { useState } from 'react';
import {
    create as createBusiness,
    switchMethod as switchBusiness,
} from '@/actions/App/Http/Controllers/BusinessController';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    useSidebar,
} from '@/components/ui/sidebar';
import { Spinner } from '@/components/ui/spinner';
import { useIsMobile } from '@/hooks/use-mobile';
import { useInitials } from '@/hooks/use-initials';
import { useMobileNavigation } from '@/hooks/use-mobile-navigation';

export function BusinessSwitcher() {
    const { tenant } = usePage().props;
    const { state } = useSidebar();
    const isMobile = useIsMobile();
    const cleanup = useMobileNavigation();
    const getInitials = useInitials();
    const [switchingId, setSwitchingId] = useState<number | null>(null);

    const activeBusiness = tenant?.business;
    const businesses = tenant?.businesses ?? [];

    const handleSwitch = (businessId: number) => {
        if (activeBusiness?.id === businessId || switchingId !== null) {
            return;
        }

        setSwitchingId(businessId);
        router.post(
            switchBusiness.url(),
            { business_id: businessId },
            {
                preserveScroll: false,
                onFinish: () => {
                    setSwitchingId(null);
                    cleanup();
                },
            },
        );
    };

    if (!activeBusiness) {
        return (
            <SidebarMenu>
                <SidebarMenuItem>
                    <SidebarMenuButton size="lg" asChild>
                        <Link href={createBusiness.url()} onClick={cleanup}>
                            <div className="flex aspect-square size-8 shrink-0 items-center justify-center rounded-lg border border-dashed border-border bg-muted/60 text-muted-foreground">
                                <Store className="size-4" />
                            </div>
                            <div className="grid flex-1 text-left text-sm leading-tight">
                                <span className="truncate font-medium">
                                    Create business
                                </span>
                                <span className="truncate text-xs text-muted-foreground">
                                    Complete setup
                                </span>
                            </div>
                        </Link>
                    </SidebarMenuButton>
                </SidebarMenuItem>
            </SidebarMenu>
        );
    }

    return (
        <SidebarMenu>
            <SidebarMenuItem>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <SidebarMenuButton
                            size="lg"
                            className="border border-border bg-card/80 shadow-xs hover:bg-accent data-[state=open]:bg-accent"
                            data-test="business-switcher-trigger"
                        >
                            <div className="flex aspect-square size-8 shrink-0 items-center justify-center rounded-md bg-primary text-xs font-semibold text-primary-foreground">
                                {getInitials(activeBusiness.name)}
                            </div>
                            <div className="grid min-w-0 flex-1 text-left text-sm leading-tight">
                                <span className="truncate font-medium text-foreground">
                                    {activeBusiness.name}
                                </span>
                                <span className="truncate text-[11px] text-muted-foreground">
                                    {activeBusiness.businessTypeLabel} ·{' '}
                                    {tenant.roleLabel}
                                </span>
                            </div>
                            <ChevronsUpDown className="ml-auto size-4 shrink-0 text-muted-foreground" />
                        </SidebarMenuButton>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                        className="w-(--radix-dropdown-menu-trigger-width) min-w-60 rounded-lg"
                        align="start"
                        side={
                            isMobile
                                ? 'bottom'
                                : state === 'collapsed'
                                  ? 'right'
                                  : 'bottom'
                        }
                        sideOffset={6}
                    >
                        <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">
                            Your businesses
                        </DropdownMenuLabel>
                        {businesses.map((business) => {
                            const isActive = business.id === activeBusiness.id;
                            const isSwitching = switchingId === business.id;

                            return (
                                <DropdownMenuItem
                                    key={business.id}
                                    onClick={() => handleSwitch(business.id)}
                                    disabled={switchingId !== null}
                                    className="cursor-pointer gap-2.5 py-2"
                                    data-test={`business-option-${business.id}`}
                                >
                                    <div className="flex size-7 shrink-0 items-center justify-center rounded-md border border-border bg-muted/60 text-[11px] font-semibold text-foreground">
                                        {getInitials(business.name)}
                                    </div>
                                    <div className="grid min-w-0 flex-1 leading-tight">
                                        <span className="truncate text-sm font-medium">
                                            {business.name}
                                        </span>
                                        <span className="truncate text-xs text-muted-foreground">
                                            {business.roleLabel} ·{' '}
                                            {business.businessTypeLabel}
                                        </span>
                                    </div>
                                    {isSwitching ? (
                                        <Spinner className="size-3.5 shrink-0" />
                                    ) : isActive ? (
                                        <Check className="size-4 shrink-0 text-foreground" />
                                    ) : null}
                                </DropdownMenuItem>
                            );
                        })}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem asChild>
                            <Link
                                href={createBusiness.url()}
                                onClick={cleanup}
                                className="cursor-pointer gap-2"
                            >
                                <div className="flex size-6 items-center justify-center rounded-md border border-dashed border-border">
                                    <Plus className="size-3.5" />
                                </div>
                                <span>Add new business</span>
                            </Link>
                        </DropdownMenuItem>
                        {businesses.length === 0 && (
                            <div className="flex items-center gap-2 px-2 py-2 text-xs text-muted-foreground">
                                <Building2 className="size-3.5" />
                                No businesses available
                            </div>
                        )}
                    </DropdownMenuContent>
                </DropdownMenu>
            </SidebarMenuItem>
        </SidebarMenu>
    );
}
