<?php

namespace App\Support;

/**
 * Exact integer minor-unit arithmetic helper for monetary values (2 decimal places).
 */
class MoneyMath
{
    public static function toCents(string|int|float $amount): int
    {
        return (int) round(((float) $amount) * 100);
    }

    public static function fromCents(int $cents): string
    {
        return number_format($cents / 100, 2, '.', '');
    }

    public static function percentOfCents(int $baseCents, string|int|float $percent): int
    {
        $basisPoints = (int) round(((float) $percent) * 100);

        return (int) round(($baseCents * $basisPoints) / 10000);
    }
}
