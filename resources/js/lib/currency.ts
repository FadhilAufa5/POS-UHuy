const zeroDecimalCurrencies = new Set(['IDR', 'VND', 'JPY', 'KRW']);

export function formatCurrency(
    amount: number | string | null | undefined,
    currency = 'IDR',
): string {
    const value = Number(amount ?? 0);
    const safeValue = Number.isFinite(value) ? value : 0;
    const isZeroDecimal =
        zeroDecimalCurrencies.has(currency.toUpperCase()) &&
        Number.isInteger(Math.round(safeValue * 100) / 100);

    try {
        return new Intl.NumberFormat(
            currency.toUpperCase() === 'IDR' ? 'id-ID' : 'en-US',
            {
                style: 'currency',
                currency: currency.toUpperCase(),
                minimumFractionDigits: isZeroDecimal ? 0 : 2,
                maximumFractionDigits: isZeroDecimal ? 0 : 2,
            },
        ).format(safeValue);
    } catch {
        return `${currency} ${safeValue.toFixed(2)}`;
    }
}

export function toCents(value: number | string): number {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) {
        return 0;
    }

    return Math.round(parsed * 100);
}

export function fromCents(cents: number): number {
    return cents / 100;
}
