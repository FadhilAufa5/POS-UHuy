<?php

namespace App\Enums;

enum Permission: string
{
    case BusinessView = 'business.view';
    case BusinessUpdate = 'business.update';
    case BusinessDelete = 'business.delete';

    case OutletsView = 'outlets.view';
    case OutletsManage = 'outlets.manage';

    case TeamView = 'team.view';
    case TeamManage = 'team.manage';

    case RolesView = 'roles.view';

    case PosOperate = 'pos.operate';
    case SalesView = 'sales.view';
    case SalesRefund = 'sales.refund';

    case ProductsView = 'products.view';
    case ProductsManage = 'products.manage';

    case InventoryView = 'inventory.view';
    case InventoryManage = 'inventory.manage';

    case CustomersView = 'customers.view';
    case CustomersManage = 'customers.manage';

    case ReportsView = 'reports.view';

    public function label(): string
    {
        return match ($this) {
            self::BusinessView => 'View business profile',
            self::BusinessUpdate => 'Update business settings',
            self::BusinessDelete => 'Delete business',
            self::OutletsView => 'View outlets',
            self::OutletsManage => 'Manage outlets',
            self::TeamView => 'View team members',
            self::TeamManage => 'Manage team & roles',
            self::RolesView => 'View role permissions',
            self::PosOperate => 'Operate POS register',
            self::SalesView => 'View sales transactions',
            self::SalesRefund => 'Void or refund sales',
            self::ProductsView => 'View products',
            self::ProductsManage => 'Manage products',
            self::InventoryView => 'View inventory levels',
            self::InventoryManage => 'Adjust inventory stock',
            self::CustomersView => 'View customers',
            self::CustomersManage => 'Manage customers',
            self::ReportsView => 'View business reports',
        };
    }

    public function group(): string
    {
        return match ($this) {
            self::BusinessView, self::BusinessUpdate, self::BusinessDelete => 'Business',
            self::OutletsView, self::OutletsManage => 'Outlets',
            self::TeamView, self::TeamManage, self::RolesView => 'Team & Access',
            self::PosOperate, self::SalesView, self::SalesRefund => 'Sales & POS',
            self::ProductsView, self::ProductsManage => 'Products',
            self::InventoryView, self::InventoryManage => 'Inventory',
            self::CustomersView, self::CustomersManage => 'Customers',
            self::ReportsView => 'Reports',
        };
    }

    public function description(): string
    {
        return match ($this) {
            self::BusinessView => 'Access business dashboard and general details.',
            self::BusinessUpdate => 'Edit business profile, regional settings, and tax information.',
            self::BusinessDelete => 'Permanently archive and remove the business workspace.',
            self::OutletsView => 'Browse outlets and locations belonging to the business.',
            self::OutletsManage => 'Create, edit, deactivate, and designate the primary outlet.',
            self::TeamView => 'View staff members and their assigned business roles.',
            self::TeamManage => 'Add members, update roles, deactivate, and remove members.',
            self::RolesView => 'Inspect role definitions and permission assignments.',
            self::PosOperate => 'Ring up orders, take payments, and issue receipts.',
            self::SalesView => 'Review completed and pending transaction histories.',
            self::SalesRefund => 'Process voids, returns, and customer refunds.',
            self::ProductsView => 'Browse catalog items, variants, and pricing.',
            self::ProductsManage => 'Create, update, and archive catalog products.',
            self::InventoryView => 'Monitor stock balances across outlets.',
            self::InventoryManage => 'Perform stock adjustments and outlet transfers.',
            self::CustomersView => 'Browse customer directory and history.',
            self::CustomersManage => 'Create and update customer records.',
            self::ReportsView => 'Access revenue summaries and performance insights.',
        };
    }

    public function isActiveInMvp(): bool
    {
        return match ($this) {
            self::BusinessView,
            self::BusinessUpdate,
            self::BusinessDelete,
            self::OutletsView,
            self::OutletsManage,
            self::TeamView,
            self::TeamManage,
            self::RolesView,
            self::ProductsView,
            self::ProductsManage,
            self::InventoryView,
            self::InventoryManage,
            self::PosOperate,
            self::SalesView,
            self::CustomersView,
            self::CustomersManage => true,
            default => false,
        };
    }

    /**
     * @return array<int, array{group: string, permissions: array<int, array{value: string, label: string, description: string, active: bool, roles: array<string, bool>}>}>
     */
    public static function groupedMatrix(): array
    {
        $groups = [];

        foreach (self::cases() as $permission) {
            $roles = [];

            foreach (BusinessRole::cases() as $role) {
                $roles[$role->value] = $role->hasPermission($permission);
            }

            $groups[$permission->group()][] = [
                'value' => $permission->value,
                'label' => $permission->label(),
                'description' => $permission->description(),
                'active' => $permission->isActiveInMvp(),
                'roles' => $roles,
            ];
        }

        $result = [];

        foreach ($groups as $groupName => $permissions) {
            $result[] = [
                'group' => $groupName,
                'permissions' => $permissions,
            ];
        }

        return $result;
    }
}
