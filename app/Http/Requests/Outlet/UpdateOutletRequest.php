<?php

namespace App\Http\Requests\Outlet;

use App\Models\Outlet;
use App\Support\TenantContext;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class UpdateOutletRequest extends FormRequest
{
    public function authorize(): bool
    {
        $outlet = $this->route('outlet');

        return $outlet instanceof Outlet && ($this->user()?->can('update', $outlet) ?? false);
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('code'))) {
            $this->merge(['code' => Str::upper(trim($this->input('code')))]);
        }
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $businessId = app(TenantContext::class)->businessId();
        $outlet = $this->route('outlet');
        $outletId = $outlet instanceof Outlet ? $outlet->id : null;

        return [
            'name' => ['required', 'string', 'max:255'],
            'code' => [
                'required',
                'string',
                'max:32',
                'regex:/^[A-Z0-9-]+$/',
                Rule::unique('outlets', 'code')
                    ->where('business_id', $businessId)
                    ->ignore($outletId),
            ],
            'phone' => ['nullable', 'string', 'max:50'],
            'address' => ['nullable', 'string', 'max:1000'],
            'city' => ['nullable', 'string', 'max:100'],
            'state' => ['nullable', 'string', 'max:100'],
            'postal_code' => ['nullable', 'string', 'max:20'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'code.regex' => 'Outlet code may only contain uppercase letters, numbers, and hyphens.',
            'code.unique' => 'This outlet code is already used in your business.',
        ];
    }
}
