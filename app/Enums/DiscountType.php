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
            self::None => 'Tanpa diskon',
            self::Fixed => 'Nominal tetap',
            self::Percent => 'Persentase',
        };
    }
}
