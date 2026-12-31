<?php

namespace App\Http\Requests\Business;

use App\Support\TenantContext;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class DeleteBusinessRequest extends FormRequest
{
    public function authorize(): bool
    {
        $business = app(TenantContext::class)->business();

        return $business !== null && ($this->user()?->can('delete', $business) ?? false);
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $business = app(TenantContext::class)->business();
        $businessName = $business !== null ? $business->name : '';

        return [
            'password' => ['required', 'current_password'],
            'confirmation_name' => ['required', 'string', Rule::in([$businessName])],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'confirmation_name.in' => 'Silakan ketik nama bisnis yang persis sama untuk konfirmasi penghapusan.',
        ];
    }
}
