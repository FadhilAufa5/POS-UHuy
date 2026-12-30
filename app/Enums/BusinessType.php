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
            self::General => 'General Business',
            self::Retail => 'Retail Store',
            self::FoodAndBeverage => 'Food & Beverage',
            self::Service => 'Service Business',
        };
    }

    public function description(): string
    {
        return match ($this) {
            self::General => 'Flexible daily sales, products, and customer tracking for SMEs.',
            self::Retail => 'Inventory-ready workflows for shops, minimarkets, and boutiques.',
            self::FoodAndBeverage => 'Tables, kitchen orders, and menu modifiers for cafes and restaurants.',
            self::Service => 'Appointments, staff scheduling, and service packages.',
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
