<?php

namespace App\Enums;

enum StockMovementType: string
{
    case OpeningStock = 'opening_stock';
    case StockIn = 'stock_in';
    case Adjustment = 'adjustment';
    case Opname = 'opname';
    case Sale = 'sale';

    public function label(): string
    {
        return match ($this) {
            self::OpeningStock => 'Opening stock',
            self::StockIn => 'Stock in',
            self::Adjustment => 'Adjustment',
            self::Opname => 'Stock opname',
            self::Sale => 'Sale',
        };
    }

    /**
     * @return array<int, array{value: string, label: string}>
     */
    public static function options(): array
    {
        return array_map(
            static fn (self $type): array => [
                'value' => $type->value,
                'label' => $type->label(),
            ],
            self::cases(),
        );
    }
}
