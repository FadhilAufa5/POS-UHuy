<?php

namespace App\Enums;

enum BusinessRole: string
{
    case Owner = 'owner';
    case Manager = 'manager';
    case Cashier = 'cashier';
    case Staff = 'staff';

    public function label(): string
    {
        return match ($this) {
            self::Owner => 'Pemilik',
            self::Manager => 'Manajer',
            self::Cashier => 'Kasir',
            self::Staff => 'Staf',
        };
    }

    public function description(): string
    {
        return match ($this) {
            self::Owner => 'Kontrol administratif penuh, termasuk penghapusan bisnis dan pengelolaan pemilik.',
            self::Manager => 'Mengelola outlet, anggota tim, katalog, inventori, dan laporan.',
            self::Cashier => 'Mengoperasikan kasir (POS), melihat penjualan, dan mengelola pelanggan.',
            self::Staff => 'Akses operasional harian untuk outlet, produk, dan stok barang.',
        };
    }

    /**
     * @return array<int, Permission>
     */
    public function permissions(): array
    {
        return match ($this) {
            self::Owner => Permission::cases(),
            self::Manager => [
                Permission::BusinessView,
                Permission::BusinessUpdate,
                Permission::OutletsView,
                Permission::OutletsManage,
                Permission::TeamView,
                Permission::TeamManage,
                Permission::RolesView,
                Permission::AuditView,
                Permission::BillingView,
                Permission::PosOperate,
                Permission::SalesView,
                Permission::SalesRefund,
                Permission::ProductsView,
                Permission::ProductsManage,
                Permission::InventoryView,
                Permission::InventoryManage,
                Permission::CustomersView,
                Permission::CustomersManage,
                Permission::ReportsView,
            ],
            self::Cashier => [
                Permission::BusinessView,
                Permission::OutletsView,
                Permission::PosOperate,
                Permission::SalesView,
                Permission::ProductsView,
                Permission::InventoryView,
                Permission::CustomersView,
                Permission::CustomersManage,
            ],
            self::Staff => [
                Permission::BusinessView,
                Permission::OutletsView,
                Permission::ProductsView,
                Permission::InventoryView,
            ],
        };
    }

    public function hasPermission(Permission $permission): bool
    {
        return in_array($permission, $this->permissions(), true);
    }

    /**
     * @return array<int, string>
     */
    public function permissionValues(): array
    {
        return array_map(
            static fn (Permission $permission): string => $permission->value,
            $this->permissions(),
        );
    }

    /**
     * @return array<int, self>
     */
    public static function assignableBy(self $actorRole): array
    {
        return match ($actorRole) {
            self::Owner => self::cases(),
            self::Manager => [self::Manager, self::Cashier, self::Staff],
            default => [],
        };
    }

    /**
     * @return array<int, array{value: string, label: string, description: string}>
     */
    public static function optionsFor(self $actorRole): array
    {
        return array_map(
            static fn (self $role): array => [
                'value' => $role->value,
                'label' => $role->label(),
                'description' => $role->description(),
            ],
            self::assignableBy($actorRole),
        );
    }
}
