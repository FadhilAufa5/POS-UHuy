import { Link, usePage } from '@inertiajs/react';
import {
    Bell,
    Building2,
    Calculator,
    LayoutGrid,
    Package,
    Receipt,
    Settings,
    ShieldCheck,
    Store,
    Tags,
    UserRound,
    Users,
    Warehouse,
} from 'lucide-react';
import { index as categoriesIndex } from '@/actions/App/Http/Controllers/CategoryController';
import { index as customersIndex } from '@/actions/App/Http/Controllers/CustomerController';
import { index as inventoryIndex } from '@/actions/App/Http/Controllers/InventoryController';
import { index as notificationsIndex } from '@/actions/App/Http/Controllers/NotificationController';
import { index as outletsIndex } from '@/actions/App/Http/Controllers/OutletController';
import { index as posIndex } from '@/actions/App/Http/Controllers/PosController';
import { index as productsIndex } from '@/actions/App/Http/Controllers/ProductController';
import { index as rolesIndex } from '@/actions/App/Http/Controllers/RoleController';
import { index as salesIndex } from '@/actions/App/Http/Controllers/SaleController';
import { index as teamIndex } from '@/actions/App/Http/Controllers/TeamMemberController';
import AppLogo from '@/components/app-logo';
import { BusinessSwitcher } from '@/components/business-switcher';
import { NavUser } from '@/components/nav-user';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupLabel,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarSeparator,
} from '@/components/ui/sidebar';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { hasPermission } from '@/lib/permissions';
import { dashboard } from '@/routes';
import { edit as editBusiness } from '@/routes/business';
import { edit as editProfile } from '@/routes/profile';
import type { NavItem } from '@/types';

function NavSection({ label, items }: { label: string; items: NavItem[] }) {
    const { isCurrentOrParentUrl, isCurrentUrl } = useCurrentUrl();

    if (items.length === 0) {
        return null;
    }

    return (
        <SidebarGroup className="px-2 py-1">
            <SidebarGroupLabel className="px-2 text-[11px] font-medium tracking-wide text-muted-foreground/80 uppercase">
                {label}
            </SidebarGroupLabel>
            <SidebarMenu>
                {items.map((item) => {
                    const active =
                        item.title === 'Dashboard' ||
                        item.title === 'Point of Sale'
                            ? isCurrentUrl(item.href)
                            : isCurrentOrParentUrl(item.href);

                    return (
                        <SidebarMenuItem key={item.title}>
                            <SidebarMenuButton
                                asChild
                                isActive={active}
                                tooltip={{ children: item.title }}
                            >
                                <Link href={item.href} prefetch>
                                    {item.icon && <item.icon />}
                                    <span>{item.title}</span>
                                </Link>
                            </SidebarMenuButton>
                        </SidebarMenuItem>
                    );
                })}
            </SidebarMenu>
        </SidebarGroup>
    );
}

export function AppSidebar() {
    const { tenant } = usePage().props;
    const permissions = tenant?.permissions ?? [];
    const hasBusiness = Boolean(tenant?.business?.onboardingCompleted);

    const overviewItems: NavItem[] = hasBusiness
        ? [
              {
                  title: 'Dashboard',
                  href: dashboard(),
                  icon: LayoutGrid,
              },
          ]
        : [];

    const posItems: NavItem[] = [];
    if (hasBusiness && hasPermission(permissions, 'pos.operate')) {
        posItems.push({
            title: 'Point of Sale',
            href: posIndex.url(),
            icon: Calculator,
        });
    }
    if (hasBusiness && hasPermission(permissions, 'sales.view')) {
        posItems.push({
            title: 'Sales',
            href: salesIndex.url(),
            icon: Receipt,
        });
    }
    if (hasBusiness && hasPermission(permissions, 'customers.view')) {
        posItems.push({
            title: 'Customers',
            href: customersIndex.url(),
            icon: UserRound,
        });
    }

    const catalogItems: NavItem[] = [];
    if (hasBusiness && hasPermission(permissions, 'products.view')) {
        catalogItems.push(
            {
                title: 'Products',
                href: productsIndex.url(),
                icon: Package,
            },
            {
                title: 'Categories',
                href: categoriesIndex.url(),
                icon: Tags,
            },
        );
    }
    if (hasBusiness && hasPermission(permissions, 'inventory.view')) {
        catalogItems.push({
            title: 'Inventory',
            href: inventoryIndex.url(),
            icon: Warehouse,
        });
    }

    const workspaceItems: NavItem[] = [];
    if (hasBusiness && hasPermission(permissions, 'outlets.view')) {
        workspaceItems.push({
            title: 'Outlets',
            href: outletsIndex.url(),
            icon: Store,
        });
    }
    if (hasBusiness && hasPermission(permissions, 'team.view')) {
        workspaceItems.push({
            title: 'Team',
            href: teamIndex.url(),
            icon: Users,
        });
    }
    if (hasBusiness && hasPermission(permissions, 'roles.view')) {
        workspaceItems.push({
            title: 'Roles & Access',
            href: rolesIndex.url(),
            icon: ShieldCheck,
        });
    }

    const settingsItems: NavItem[] = [];
    if (hasBusiness && hasPermission(permissions, 'business.view')) {
        settingsItems.push({
            title: 'Business Profile',
            href: editBusiness(),
            icon: Building2,
        });
    }
    settingsItems.push(
        {
            title: 'Notifications',
            href: notificationsIndex.url(),
            icon: Bell,
        },
        {
            title: 'Account Settings',
            href: editProfile(),
            icon: Settings,
        },
    );

    return (
        <Sidebar collapsible="icon" variant="sidebar">
            <SidebarHeader className="gap-3 px-2 pt-3 pb-2">
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton
                            size="lg"
                            asChild
                            className="hover:bg-transparent active:bg-transparent"
                        >
                            <Link
                                href={hasBusiness ? dashboard() : editProfile()}
                                prefetch
                            >
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>

                <BusinessSwitcher />
            </SidebarHeader>

            <SidebarSeparator className="mx-2" />

            <SidebarContent className="gap-1 pt-2">
                <NavSection label="Overview" items={overviewItems} />
                <NavSection label="POS & Sales" items={posItems} />
                <NavSection label="Catalog & Stock" items={catalogItems} />
                <NavSection label="Workspace" items={workspaceItems} />
                <NavSection label="Manage" items={settingsItems} />
            </SidebarContent>

            <SidebarFooter className="border-t border-sidebar-border/80 pt-2">
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
