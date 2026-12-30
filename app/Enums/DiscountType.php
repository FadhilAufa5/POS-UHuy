<?php

namespace App\Enums;

enum DiscountType: string
{
    case None = 'none';
    case Fixed = 'fixed';
    case Percent = 'percent';

    public function label(): string
    {
        return match ($this) {
            self::None => 'No discount',
            self::Fixed => 'Fixed amount',
            self::Percent => 'Percentage',
        };
    }
}
