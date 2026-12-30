<?php

namespace App\Support;

class RegionalOptions
{
    /**
     * @return array<int, array{code: string, label: string}>
     */
    public static function countries(): array
    {
        return [
            ['code' => 'ID', 'label' => 'Indonesia'],
            ['code' => 'SG', 'label' => 'Singapore'],
            ['code' => 'MY', 'label' => 'Malaysia'],
            ['code' => 'PH', 'label' => 'Philippines'],
            ['code' => 'TH', 'label' => 'Thailand'],
            ['code' => 'VN', 'label' => 'Vietnam'],
            ['code' => 'US', 'label' => 'United States'],
            ['code' => 'GB', 'label' => 'United Kingdom'],
            ['code' => 'AU', 'label' => 'Australia'],
        ];
    }

    /**
     * @return array<int, string>
     */
    public static function countryCodes(): array
    {
        return array_column(self::countries(), 'code');
    }

    /**
     * @return array<int, array{code: string, label: string}>
     */
    public static function currencies(): array
    {
        return [
            ['code' => 'IDR', 'label' => 'IDR — Indonesian Rupiah'],
            ['code' => 'USD', 'label' => 'USD — US Dollar'],
            ['code' => 'SGD', 'label' => 'SGD — Singapore Dollar'],
            ['code' => 'MYR', 'label' => 'MYR — Malaysian Ringgit'],
            ['code' => 'PHP', 'label' => 'PHP — Philippine Peso'],
            ['code' => 'THB', 'label' => 'THB — Thai Baht'],
            ['code' => 'VND', 'label' => 'VND — Vietnamese Dong'],
            ['code' => 'GBP', 'label' => 'GBP — British Pound'],
            ['code' => 'AUD', 'label' => 'AUD — Australian Dollar'],
            ['code' => 'EUR', 'label' => 'EUR — Euro'],
        ];
    }

    /**
     * @return array<int, string>
     */
    public static function currencyCodes(): array
    {
        return array_column(self::currencies(), 'code');
    }

    /**
     * @return array<int, array{value: string, label: string}>
     */
    public static function timezones(): array
    {
        return [
            ['value' => 'Asia/Jakarta', 'label' => 'Asia/Jakarta (WIB, UTC+7)'],
            ['value' => 'Asia/Makassar', 'label' => 'Asia/Makassar (WITA, UTC+8)'],
            ['value' => 'Asia/Jayapura', 'label' => 'Asia/Jayapura (WIT, UTC+9)'],
            ['value' => 'Asia/Singapore', 'label' => 'Asia/Singapore (SGT, UTC+8)'],
            ['value' => 'Asia/Kuala_Lumpur', 'label' => 'Asia/Kuala_Lumpur (MYT, UTC+8)'],
            ['value' => 'Asia/Manila', 'label' => 'Asia/Manila (PHT, UTC+8)'],
            ['value' => 'Asia/Bangkok', 'label' => 'Asia/Bangkok (ICT, UTC+7)'],
            ['value' => 'Asia/Ho_Chi_Minh', 'label' => 'Asia/Ho_Chi_Minh (ICT, UTC+7)'],
            ['value' => 'Australia/Sydney', 'label' => 'Australia/Sydney (AEST/AEDT)'],
            ['value' => 'Europe/London', 'label' => 'Europe/London (GMT/BST)'],
            ['value' => 'America/New_York', 'label' => 'America/New_York (EST/EDT)'],
            ['value' => 'UTC', 'label' => 'UTC'],
        ];
    }

    /**
     * @return array<int, string>
     */
    public static function timezoneValues(): array
    {
        return array_column(self::timezones(), 'value');
    }
}
