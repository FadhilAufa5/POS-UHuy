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
    case AuditView = 'audit.view';
    case BillingView = 'billing.view';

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
            self::BusinessView => 'Lihat profil bisnis',
            self::BusinessUpdate => 'Ubah pengaturan bisnis',
            self::BusinessDelete => 'Hapus bisnis',
            self::OutletsView => 'Lihat outlet',
            self::OutletsManage => 'Kelola outlet',
            self::TeamView => 'Lihat anggota tim',
            self::TeamManage => 'Kelola tim & peran',
            self::RolesView => 'Lihat izin peran',
            self::AuditView => 'Lihat log audit',
            self::BillingView => 'Lihat paket & kuota',
            self::PosOperate => 'Operasikan kasir (POS)',
            self::SalesView => 'Lihat transaksi penjualan',
            self::SalesRefund => 'Batalkan atau refund penjualan',
            self::ProductsView => 'Lihat produk',
            self::ProductsManage => 'Kelola produk',
            self::InventoryView => 'Lihat stok inventori',
            self::InventoryManage => 'Sesuaikan stok inventori',
            self::CustomersView => 'Lihat pelanggan',
            self::CustomersManage => 'Kelola pelanggan',
            self::ReportsView => 'Lihat laporan bisnis',
        };
    }

    public function group(): string
    {
        return match ($this) {
            self::BusinessView, self::BusinessUpdate, self::BusinessDelete => 'Bisnis',
            self::OutletsView, self::OutletsManage => 'Outlet',
            self::TeamView, self::TeamManage, self::RolesView, self::AuditView => 'Tim & Akses',
            self::BillingView => 'Bisnis',
            self::PosOperate, self::SalesView, self::SalesRefund => 'Penjualan & POS',
            self::ProductsView, self::ProductsManage => 'Produk',
            self::InventoryView, self::InventoryManage => 'Inventori',
            self::CustomersView, self::CustomersManage => 'Pelanggan',
            self::ReportsView => 'Laporan',
        };
    }

    public function description(): string
    {
        return match ($this) {
            self::BusinessView => 'Mengakses dashboard bisnis dan informasi umum.',
            self::BusinessUpdate => 'Mengubah profil bisnis, pengaturan wilayah, dan informasi pajak.',
            self::BusinessDelete => 'Mengarsipkan dan menghapus ruang kerja bisnis.',
            self::OutletsView => 'Melihat daftar outlet dan lokasi milik bisnis.',
            self::OutletsManage => 'Membuat, mengubah, menonaktifkan, dan menetapkan outlet utama.',
            self::TeamView => 'Melihat anggota staf beserta peran bisnisnya.',
            self::TeamManage => 'Menambah anggota, mengubah peran, menonaktifkan, dan mengeluarkan anggota.',
            self::RolesView => 'Memeriksa definisi peran dan penetapan izin.',
            self::AuditView => 'Meninjau log aktivitas permanen untuk tindakan penting ruang kerja.',
            self::BillingView => 'Melihat paket langganan aktif, batas, dan pemakaian sumber daya.',
            self::PosOperate => 'Memproses pesanan, menerima pembayaran, dan menerbitkan struk.',
            self::SalesView => 'Meninjau riwayat transaksi selesai dan tertunda.',
            self::SalesRefund => 'Memproses pembatalan, retur, dan pengembalian dana pelanggan.',
            self::ProductsView => 'Melihat daftar produk katalog, varian, dan harga.',
            self::ProductsManage => 'Membuat, mengubah, dan mengarsipkan produk katalog.',
            self::InventoryView => 'Memantau saldo stok di seluruh outlet.',
            self::InventoryManage => 'Melakukan penyesuaian stok dan stok opname.',
            self::CustomersView => 'Melihat direktori dan riwayat pelanggan.',
            self::CustomersManage => 'Membuat dan memperbarui data pelanggan.',
            self::ReportsView => 'Mengakses ringkasan pendapatan dan analitik performa.',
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
            self::AuditView,
            self::BillingView,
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
