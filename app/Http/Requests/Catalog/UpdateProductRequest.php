<?php

namespace App\Http\Requests\Catalog;

use App\Enums\ProductStatus;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Support\TenantContext;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateProductRequest extends FormRequest
{
    public function authorize(): bool
    {
        $product = $this->route('product');

        return $product instanceof Product && ($this->user()?->can('update', $product) ?? false);
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('sku'))) {
            $this->merge(['sku' => Str::upper(trim($this->input('sku')))]);
        }

        if ($this->input('category_id') === '' || $this->input('category_id') === 'none') {
            $this->merge(['category_id' => null]);
        }

        if (is_array($this->input('variants'))) {
            $variants = [];
            foreach ($this->input('variants') as $variant) {
                if (! is_array($variant)) {
                    continue;
                }
                if (isset($variant['sku']) && is_string($variant['sku'])) {
                    $variant['sku'] = Str::upper(trim($variant['sku']));
                }
                $variants[] = $variant;
            }
            $this->merge(['variants' => $variants]);
        }
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $businessId = app(TenantContext::class)->businessId();
        $product = $this->route('product');
        $productId = $product instanceof Product ? $product->id : null;

        return [
            'category_id' => [
                'nullable',
                'integer',
                Rule::exists('categories', 'id')
                    ->where('business_id', $businessId)
                    ->whereNull('deleted_at'),
            ],
            'name' => ['required', 'string', 'max:255'],
            'sku' => [
                'required',
                'string',
                'max:64',
                Rule::unique('products', 'sku')
                    ->where('business_id', $businessId)
                    ->ignore($productId),
                Rule::unique('product_variants', 'sku')->where('business_id', $businessId),
            ],
            'barcode' => ['nullable', 'string', 'max:64'],
            'description' => ['nullable', 'string', 'max:2000'],
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'extensions:jpg,jpeg,png,webp', 'dimensions:max_width=4096,max_height=4096', 'max:2048'],
            'remove_image' => ['sometimes', 'boolean'],
            'cost_price' => ['required', 'numeric', 'min:0', 'max:999999999999'],
            'selling_price' => ['required', 'numeric', 'min:0', 'max:999999999999'],
            'unit' => ['required', 'string', 'max:32'],
            'status' => ['required', 'string', Rule::in([ProductStatus::Active->value, ProductStatus::Draft->value, ProductStatus::Archived->value])],
            'track_stock' => ['sometimes', 'boolean'],
            'min_stock' => ['sometimes', 'integer', 'min:0', 'max:1000000'],
            'has_variants' => ['sometimes', 'boolean'],
            'variants' => ['sometimes', 'array', 'max:50'],
            'variants.*.id' => ['nullable', 'integer'],
            'variants.*.name' => ['required', 'string', 'max:120'],
            'variants.*.sku' => ['required', 'string', 'max:64', 'distinct'],
            'variants.*.barcode' => ['nullable', 'string', 'max:64'],
            'variants.*.cost_price' => ['required', 'numeric', 'min:0', 'max:999999999999'],
            'variants.*.selling_price' => ['required', 'numeric', 'min:0', 'max:999999999999'],
            'variants.*.min_stock' => ['sometimes', 'integer', 'min:0', 'max:1000000'],
            'variants.*.is_active' => ['sometimes', 'boolean'],
        ];
    }

    /**
     * @return array<int, callable(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                $businessId = app(TenantContext::class)->businessId();
                $product = $this->route('product');
                $productId = $product instanceof Product ? $product->id : null;
                $hasVariants = $this->boolean('has_variants');
                $variants = $this->input('variants', []);
                $parentSku = Str::upper(trim((string) $this->input('sku', '')));

                if ($hasVariants && (! is_array($variants) || count($variants) === 0)) {
                    $validator->errors()->add('variants', 'Add at least one variant when variants are enabled.');

                    return;
                }

                if (! is_array($variants) || ! $hasVariants) {
                    return;
                }

                foreach ($variants as $index => $variant) {
                    if (! is_array($variant)) {
                        continue;
                    }

                    $variantSku = Str::upper(trim((string) ($variant['sku'] ?? '')));
                    $variantId = isset($variant['id']) && $variant['id'] !== '' ? (int) $variant['id'] : null;

                    if ($variantSku === $parentSku) {
                        $validator->errors()->add("variants.{$index}.sku", 'Variant SKU must differ from the parent product SKU.');

                        continue;
                    }

                    $existsInProducts = Product::query()
                        ->where('business_id', $businessId)
                        ->where('sku', $variantSku)
                        ->when($productId !== null, fn ($q) => $q->whereKeyNot($productId))
                        ->exists();

                    $existsInVariants = ProductVariant::query()
                        ->where('business_id', $businessId)
                        ->where('sku', $variantSku)
                        ->when($variantId !== null, fn ($q) => $q->whereKeyNot($variantId))
                        ->exists();

                    if ($existsInProducts || $existsInVariants) {
                        $validator->errors()->add("variants.{$index}.sku", 'This variant SKU is already used in your business.');
                    }
                }
            },
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'sku.unique' => 'SKU ini sudah digunakan di bisnis Anda.',
            'image.mimes' => 'Gambar produk harus berformat JPG, JPEG, PNG, atau WEBP.',
            'image.max' => 'Ukuran gambar produk tidak boleh melebihi 2 MB.',
        ];
    }
}
