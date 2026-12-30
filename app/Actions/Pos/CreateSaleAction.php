<?php

namespace App\Actions\Pos;

use App\Enums\DiscountType;
use App\Enums\PaymentMethod;
use App\Enums\ProductStatus;
use App\Models\Business;
use App\Models\Customer;
use App\Models\InventoryStock;
use App\Models\Outlet;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Sale;
use App\Models\SaleItem;
use App\Models\User;
use App\Services\InventoryService;
use App\Support\MoneyMath;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class CreateSaleAction
{
    public function __construct(private readonly InventoryService $inventory) {}

    /**
     * Validate items, recalculate all money values server-side in integer minor units,
     * persist the sale and line snapshots, and deduct outlet stock via InventoryService.
     *
     * @param  array<string, mixed>  $payload
     */
    public function handle(Business $business, User $cashier, array $payload): Sale
    {
        return DB::transaction(function () use ($business, $cashier, $payload): Sale {
            $outlet = Outlet::query()->active()->find((int) $payload['outlet_id']);
            if ($outlet === null) {
                throw ValidationException::withMessages([
                    'outlet_id' => 'Please select an active outlet for this business.',
                ]);
            }

            $customer = null;
            if (! empty($payload['customer_id'])) {
                $customer = Customer::query()->active()->find((int) $payload['customer_id']);
                if ($customer === null) {
                    throw ValidationException::withMessages([
                        'customer_id' => 'The selected customer could not be found.',
                    ]);
                }
            }

            /** @var array<int, array{product_id: int, product_variant_id?: int|null, quantity: int}> $rawItems */
            $rawItems = $payload['items'];
            $consolidated = [];

            foreach ($rawItems as $row) {
                $productId = (int) $row['product_id'];
                $variantId = isset($row['product_variant_id']) && (int) $row['product_variant_id'] > 0
                    ? (int) $row['product_variant_id']
                    : null;
                $quantity = (int) $row['quantity'];

                if ($quantity <= 0) {
                    throw ValidationException::withMessages([
                        'items' => 'Every cart item must have a quantity greater than zero.',
                    ]);
                }

                $key = InventoryStock::makeItemKey($productId, $variantId);
                if (! isset($consolidated[$key])) {
                    $consolidated[$key] = [
                        'product_id' => $productId,
                        'product_variant_id' => $variantId,
                        'quantity' => 0,
                    ];
                }
                $consolidated[$key]['quantity'] += $quantity;
            }

            if ($consolidated === []) {
                throw ValidationException::withMessages([
                    'items' => 'Your cart is empty. Add at least one product before checkout.',
                ]);
            }

            $productIds = array_values(array_unique(array_column($consolidated, 'product_id')));
            $products = Product::query()
                ->with('variants')
                ->whereIn('id', $productIds)
                ->where('status', ProductStatus::Active->value)
                ->get()
                ->keyBy('id');

            $lineSnapshots = [];
            $subtotalCents = 0;

            foreach ($consolidated as $entry) {
                /** @var Product|null $product */
                $product = $products->get($entry['product_id']);
                if ($product === null) {
                    throw ValidationException::withMessages([
                        'items' => 'One or more products in your cart are unavailable or archived.',
                    ]);
                }

                /** @var ProductVariant|null $variant */
                $variant = null;
                if ($entry['product_variant_id'] !== null) {
                    $variant = $product->variants
                        ->where('id', $entry['product_variant_id'])
                        ->where('is_active', true)
                        ->first();

                    if ($variant === null) {
                        throw ValidationException::withMessages([
                            'items' => "The selected variant for {$product->name} is unavailable.",
                        ]);
                    }
                } elseif ($product->has_variants) {
                    throw ValidationException::withMessages([
                        'items' => "Please select a variant for {$product->name}.",
                    ]);
                }

                $unitCost = $variant !== null ? $variant->cost_price : $product->cost_price;
                $unitPrice = $variant !== null ? $variant->selling_price : $product->selling_price;
                $unitPriceCents = MoneyMath::toCents($unitPrice);
                $lineTotalCents = $unitPriceCents * $entry['quantity'];
                $subtotalCents += $lineTotalCents;

                $lineSnapshots[] = [
                    'product' => $product,
                    'variant' => $variant,
                    'quantity' => $entry['quantity'],
                    'unit_cost' => MoneyMath::fromCents(MoneyMath::toCents($unitCost)),
                    'unit_price' => MoneyMath::fromCents($unitPriceCents),
                    'line_total' => MoneyMath::fromCents($lineTotalCents),
                ];
            }

            $discountType = DiscountType::from((string) ($payload['discount_type'] ?? DiscountType::None->value));
            $discountValueInput = (float) ($payload['discount_value'] ?? 0);
            $discountAmountCents = 0;
            $storedDiscountValue = '0.00';

            if ($discountType === DiscountType::Fixed) {
                $discountAmountCents = max(0, MoneyMath::toCents($discountValueInput));
                if ($discountAmountCents > $subtotalCents) {
                    throw ValidationException::withMessages([
                        'discount_value' => 'Discount cannot exceed the subtotal.',
                    ]);
                }
                $storedDiscountValue = MoneyMath::fromCents($discountAmountCents);
            } elseif ($discountType === DiscountType::Percent) {
                if ($discountValueInput < 0 || $discountValueInput > 100) {
                    throw ValidationException::withMessages([
                        'discount_value' => 'Discount percentage must be between 0 and 100.',
                    ]);
                }
                $discountAmountCents = MoneyMath::percentOfCents($subtotalCents, $discountValueInput);
                $storedDiscountValue = number_format($discountValueInput, 2, '.', '');
            }

            $taxableCents = max(0, $subtotalCents - $discountAmountCents);

            $applyTax = (bool) ($payload['apply_tax'] ?? ((float) $business->tax_rate > 0));
            $taxRateValue = $applyTax
                ? (array_key_exists('tax_rate', $payload) && $payload['tax_rate'] !== null && $payload['tax_rate'] !== ''
                    ? (float) $payload['tax_rate']
                    : (float) $business->tax_rate)
                : 0.0;

            if ($taxRateValue < 0 || $taxRateValue > 100) {
                throw ValidationException::withMessages([
                    'tax_rate' => 'Tax rate must be between 0 and 100.',
                ]);
            }

            $taxAmountCents = $applyTax && $taxRateValue > 0
                ? MoneyMath::percentOfCents($taxableCents, $taxRateValue)
                : 0;
            $grandTotalCents = $taxableCents + $taxAmountCents;

            $paymentMethod = PaymentMethod::from((string) $payload['payment_method']);
            $paymentReference = isset($payload['payment_reference']) && is_string($payload['payment_reference'])
                ? (trim($payload['payment_reference']) !== '' ? trim($payload['payment_reference']) : null)
                : null;

            if ($paymentMethod === PaymentMethod::Cash) {
                $cashReceivedCents = MoneyMath::toCents($payload['cash_received'] ?? 0);
                if ($cashReceivedCents < $grandTotalCents) {
                    throw ValidationException::withMessages([
                        'cash_received' => 'Cash received must be at least the grand total.',
                    ]);
                }
                $amountPaidCents = $cashReceivedCents;
                $changeCents = $cashReceivedCents - $grandTotalCents;
                $paymentReference = null;
            } else {
                $amountPaidCents = $grandTotalCents;
                $changeCents = 0;
            }

            $invoiceNumber = $this->generateInvoiceNumber();

            $sale = Sale::create([
                'business_id' => $business->id,
                'outlet_id' => $outlet->id,
                'customer_id' => $customer?->id,
                'cashier_id' => $cashier->id,
                'invoice_number' => $invoiceNumber,
                'status' => 'completed',
                'customer_name' => $customer->name ?? 'Walk-in Customer',
                'subtotal' => MoneyMath::fromCents($subtotalCents),
                'discount_type' => $discountType,
                'discount_value' => $storedDiscountValue,
                'discount_amount' => MoneyMath::fromCents($discountAmountCents),
                'tax_rate' => number_format($taxRateValue, 2, '.', ''),
                'tax_amount' => MoneyMath::fromCents($taxAmountCents),
                'grand_total' => MoneyMath::fromCents($grandTotalCents),
                'payment_method' => $paymentMethod,
                'payment_reference' => $paymentReference,
                'amount_paid' => MoneyMath::fromCents($amountPaidCents),
                'change_amount' => MoneyMath::fromCents($changeCents),
                'notes' => isset($payload['notes']) && is_string($payload['notes']) && trim($payload['notes']) !== ''
                    ? trim($payload['notes'])
                    : null,
                'sold_at' => now(),
            ]);

            foreach ($lineSnapshots as $line) {
                /** @var Product $product */
                $product = $line['product'];
                /** @var ProductVariant|null $variant */
                $variant = $line['variant'];

                SaleItem::create([
                    'business_id' => $business->id,
                    'sale_id' => $sale->id,
                    'product_id' => $product->id,
                    'product_variant_id' => $variant?->id,
                    'product_name' => $product->name,
                    'variant_name' => $variant?->name,
                    'sku' => $variant !== null ? $variant->sku : $product->sku,
                    'unit' => $product->unit,
                    'unit_cost' => $line['unit_cost'],
                    'unit_price' => $line['unit_price'],
                    'quantity' => $line['quantity'],
                    'line_discount' => '0.00',
                    'line_total' => $line['line_total'],
                ]);

                if ($product->track_stock) {
                    $this->inventory->recordSaleDeduction(
                        outlet: $outlet,
                        product: $product,
                        variant: $variant,
                        quantity: $line['quantity'],
                        actor: $cashier,
                        saleId: $sale->id,
                        invoiceNumber: $sale->invoice_number,
                    );
                }
            }

            return $sale->load(['outlet', 'customer', 'cashier', 'items']);
        });
    }

    private function generateInvoiceNumber(): string
    {
        $prefix = 'INV-'.now()->format('Ymd').'-';

        $latest = Sale::query()
            ->where('invoice_number', 'like', $prefix.'%')
            ->lockForUpdate()
            ->orderByDesc('invoice_number')
            ->value('invoice_number');

        $nextNumber = 1;
        if (is_string($latest) && str_starts_with($latest, $prefix)) {
            $suffix = substr($latest, strlen($prefix));
            if (ctype_digit($suffix)) {
                $nextNumber = ((int) $suffix) + 1;
            }
        }

        return $prefix.str_pad((string) $nextNumber, 4, '0', STR_PAD_LEFT);
    }
}
