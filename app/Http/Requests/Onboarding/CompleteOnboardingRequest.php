<?php

namespace App\Http\Requests\Onboarding;

use App\Enums\BusinessType;
use App\Support\RegionalOptions;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class CompleteOnboardingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('outlet_code'))) {
            $this->merge(['outlet_code' => Str::upper(trim($this->input('outlet_code')))]);
        }

        if (is_string($this->input('country'))) {
            $this->merge(['country' => Str::upper(trim($this->input('country')))]);
        }

        if (is_string($this->input('currency'))) {
            $this->merge(['currency' => Str::upper(trim($this->input('currency')))]);
        }
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'business_type' => ['required', 'string', Rule::in(BusinessType::availableValues())],
            'legal_name' => ['nullable', 'string', 'max:255'],
            'email' => ['nullable', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:50'],
            'address' => ['nullable', 'string', 'max:1000'],
            'city' => ['nullable', 'string', 'max:100'],
            'state' => ['nullable', 'string', 'max:100'],
            'postal_code' => ['nullable', 'string', 'max:20'],
            'country' => ['required', 'string', Rule::in(RegionalOptions::countryCodes())],
            'currency' => ['required', 'string', Rule::in(RegionalOptions::currencyCodes())],
            'timezone' => ['required', 'string', Rule::in(RegionalOptions::timezoneValues())],
            'tax_number' => ['nullable', 'string', 'max:100'],
            'outlet_name' => ['required', 'string', 'max:255'],
            'outlet_code' => ['required', 'string', 'max:32', 'regex:/^[A-Z0-9-]+$/'],
            'outlet_phone' => ['nullable', 'string', 'max:50'],
            'outlet_same_address' => ['sometimes', 'boolean'],
            'outlet_address' => ['nullable', 'string', 'max:1000'],
            'outlet_city' => ['nullable', 'string', 'max:100'],
            'outlet_state' => ['nullable', 'string', 'max:100'],
            'outlet_postal_code' => ['nullable', 'string', 'max:20'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'name.required' => 'Silakan masukkan nama bisnis Anda.',
            'business_type.in' => 'Silakan pilih jenis bisnis yang tersedia saat ini.',
            'outlet_name.required' => 'Silakan masukkan nama untuk outlet pertama Anda.',
            'outlet_code.required' => 'Silakan masukkan kode singkat untuk outlet pertama Anda.',
            'outlet_code.regex' => 'Kode outlet hanya boleh berisi huruf kapital, angka, dan tanda hubung.',
        ];
    }
}
