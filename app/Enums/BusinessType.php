<?php

namespace App\Enums;

enum BusinessType: string
{
    case General = 'general';
    case Retail = 'retail';
    case FoodAndBeverage = 'fnb';
    case Service = 'service';

    public function label(): string
    {
        return match ($this) {
            self::General => 'Bisnis Umum',
            self::Retail => 'Toko Ritel',
            self::FoodAndBeverage => 'Makanan & Minuman',
            self::Service => 'Bisnis Jasa',
        };
    }

    public function description(): string
    {
        return match ($this) {
            self::General => 'Penjualan harian fleksibel, produk, dan pelanggan untuk UMKM.',
            self::Retail => 'Alur kerja siap inventori untuk toko, minimarket, dan butik.',
            self::FoodAndBeverage => 'Meja, pesanan dapur, dan modifikasi menu untuk kafe & restoran.',
            self::Service => 'Janji temu, jadwal staf, dan paket layanan.',
        };
    }

    public function isAvailable(): bool
    {
        return match ($this) {
            self::General, self::Retail => true,
            self::FoodAndBeverage, self::Service => false,
        };
    }

    /**
     * @return array<int, self>
     */
    public static function availableCases(): array
    {
        return array_values(array_filter(
            self::cases(),
            static fn (self $type): bool => $type->isAvailable(),
        ));
    }

    /**
     * @return array<int, string>
     */
    public static function availableValues(): array
    {
        return array_map(
            static fn (self $type): string => $type->value,
            self::availableCases(),
        );
    }

    /**
     * @return array<int, array{value: string, label: string, description: string, available: bool}>
     */
    public static function options(): array
    {
        return array_map(
            static fn (self $type): array => [
                'value' => $type->value,
                'label' => $type->label(),
                'description' => $type->description(),
                'available' => $type->isAvailable(),
            ],
            self::cases(),
        );
    }
}
