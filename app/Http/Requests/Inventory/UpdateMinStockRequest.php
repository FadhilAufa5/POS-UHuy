<?php

namespace App\Http\Requests\Inventory;

use App\Enums\Permission;
use App\Support\TenantContext;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class UpdateMinStockRequest extends FormRequest
{
    public function authorize(): bool
    {
        return Gate::allows(Permission::InventoryManage->value);
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $businessId = app(TenantContext::class)->businessId();

        return [
            'outlet_id' => [
                'required',
                'integer',
                Rule::exists('outlets', 'id')
                    ->where('business_id', $businessId)
                    ->whereNull('deleted_at'),
            ],
            'product_id' => [
                'required',
                'integer',
                Rule::exists('products', 'id')
                    ->where('business_id', $businessId)
                    ->whereNull('deleted_at'),
            ],
            'product_variant_id' => [
                'nullable',
                'integer',
                Rule::exists('product_variants', 'id')->where('business_id', $businessId),
            ],
            'min_stock' => ['required', 'integer', 'min:0', 'max:1000000'],
        ];
    }
}
