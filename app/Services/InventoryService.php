<?php

namespace App\Services;

use App\Enums\BusinessRole;
use App\Enums\MembershipStatus;
use App\Enums\StockMovementType;
use App\Models\BusinessMembership;
use App\Models\InventoryStock;
use App\Models\Outlet;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\StockMovement;
use App\Models\User;
use App\Notifications\BusinessActivityNotification;
use App\Support\MoneyMath;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Single authoritative service for every inventory quantity mutation.
 * Guarantees that every stock quantity change writes an immutable StockMovement audit record.
 */
class InventoryService
{
    public function stockIn(
        Outlet $outlet,
        Product $product,
        ?ProductVariant $variant,
        int $quantity,
        ?User $actor,
        ?string $unitCost = null,
        ?string $reason = null,
        ?string $notes = null,
        StockMovementType $type = StockMovementType::StockIn,
        ?string $referenceCode = null,
    ): StockMovement {
        if ($quantity <= 0) {
            throw ValidationException::withMessages([
                'quantity' => 'Stock-in quantity must be greater than zero.',
            ]);
        }

        return DB::transaction(function () use (
            $outlet,
            $product,
            $variant,
            $quantity,
            $actor,
            $unitCost,
            $reason,
            $notes,
            $type,
            $referenceCode,
        ): StockMovement {
            return $this->applyDelta(
                outlet: $outlet,
                product: $product,
                variant: $variant,
                delta: $quantity,
                type: $type,
                actor: $actor,
                unitCost: $unitCost ?? ($variant !== null ? $variant->cost_price : $product->cost_price),
                referenceType: 'manual',
                referenceId: null,
                referenceCode: $referenceCode,
                reason: $reason ?? 'Stock received',
                notes: $notes,
                errorField: 'quantity',
            );
        });
    }

    public function adjust(
        Outlet $outlet,
        Product $product,
        ?ProductVariant $variant,
        int $quantityChange,
        ?User $actor,
        string $reason,
        ?string $notes = null,
    ): StockMovement {
        if ($quantityChange === 0) {
            throw ValidationException::withMessages([
                'quantity_change' => 'Adjustment quantity cannot be zero.',
            ]);
        }

        return DB::transaction(function () use (
            $outlet,
            $product,
            $variant,
            $quantityChange,
            $actor,
            $reason,
            $notes,
        ): StockMovement {
            return $this->applyDelta(
                outlet: $outlet,
                product: $product,
                variant: $variant,
                delta: $quantityChange,
                type: StockMovementType::Adjustment,
                actor: $actor,
                unitCost: $variant !== null ? $variant->cost_price : $product->cost_price,
                referenceType: 'manual',
                referenceId: null,
                referenceCode: null,
                reason: $reason,
                notes: $notes,
                errorField: 'quantity_change',
            );
        });
    }

    public function recordSaleDeduction(
        Outlet $outlet,
        Product $product,
        ?ProductVariant $variant,
        int $quantity,
        ?User $actor,
        int $saleId,
        string $invoiceNumber,
    ): StockMovement {
        $label = $variant !== null
            ? "{$product->name} ({$variant->name})"
            : $product->name;

        return $this->applyDelta(
            outlet: $outlet,
            product: $product,
            variant: $variant,
            delta: -$quantity,
            type: StockMovementType::Sale,
            actor: $actor,
            unitCost: $variant !== null ? $variant->cost_price : $product->cost_price,
            referenceType: 'sale',
            referenceId: $saleId,
            referenceCode: $invoiceNumber,
            reason: "POS sale {$invoiceNumber}",
            notes: null,
            errorField: 'items',
            insufficientMessage: "Insufficient stock for {$label} at {$outlet->name}.",
        );
    }

    /**
     * Set an item's stock to the counted quantity during stock opname, recording a movement if changed.
     *
     * @return array{system_quantity: int, difference: int, movement: StockMovement|null}
     */
    public function applyOpnameCount(
        Outlet $outlet,
        Product $product,
        ?ProductVariant $variant,
        int $countedQuantity,
        ?User $actor,
        int $opnameId,
        string $opnameCode,
        ?string $notes = null,
    ): array {
        if ($countedQuantity < 0) {
            throw ValidationException::withMessages([
                'items' => 'Counted quantity cannot be negative.',
            ]);
        }

        $stock = $this->lockOrCreateStock($outlet, $product, $variant);
        $before = $stock->quantity;
        $difference = $countedQuantity - $before;

        if ($difference === 0) {
            return [
                'system_quantity' => $before,
                'difference' => 0,
                'movement' => null,
            ];
        }

        $movement = $this->applyDelta(
            outlet: $outlet,
            product: $product,
            variant: $variant,
            delta: $difference,
            type: StockMovementType::Opname,
            actor: $actor,
            unitCost: $variant !== null ? $variant->cost_price : $product->cost_price,
            referenceType: 'opname',
            referenceId: $opnameId,
            referenceCode: $opnameCode,
            reason: "Stock opname {$opnameCode}",
            notes: $notes,
            errorField: 'items',
            prelockedStock: $stock,
        );

        return [
            'system_quantity' => $before,
            'difference' => $difference,
            'movement' => $movement,
        ];
    }

    public function lockOrCreateStock(
        Outlet $outlet,
        Product $product,
        ?ProductVariant $variant,
    ): InventoryStock {
        $itemKey = InventoryStock::makeItemKey($product->id, $variant?->id);
        $defaultMin = $variant !== null ? $variant->min_stock : $product->min_stock;

        $stock = InventoryStock::query()
            ->where('outlet_id', $outlet->id)
            ->where('item_key', $itemKey)
            ->lockForUpdate()
            ->first();

        if ($stock !== null) {
            return $stock;
        }

        return InventoryStock::create([
            'business_id' => $outlet->business_id,
            'outlet_id' => $outlet->id,
            'product_id' => $product->id,
            'product_variant_id' => $variant?->id,
            'item_key' => $itemKey,
            'quantity' => 0,
            'min_stock' => $defaultMin,
        ]);
    }

    public function ensureStockRow(Outlet $outlet, Product $product, ?ProductVariant $variant): InventoryStock
    {
        $itemKey = InventoryStock::makeItemKey($product->id, $variant?->id);

        return InventoryStock::query()->firstOrCreate(
            [
                'outlet_id' => $outlet->id,
                'item_key' => $itemKey,
            ],
            [
                'business_id' => $outlet->business_id,
                'product_id' => $product->id,
                'product_variant_id' => $variant?->id,
                'quantity' => 0,
                'min_stock' => $variant !== null ? $variant->min_stock : $product->min_stock,
            ],
        );
    }

    private function applyDelta(
        Outlet $outlet,
        Product $product,
        ?ProductVariant $variant,
        int $delta,
        StockMovementType $type,
        ?User $actor,
        ?string $unitCost,
        ?string $referenceType,
        ?int $referenceId,
        ?string $referenceCode,
        ?string $reason,
        ?string $notes,
        string $errorField,
        ?string $insufficientMessage = null,
        ?InventoryStock $prelockedStock = null,
    ): StockMovement {
        if ($variant !== null && $variant->product_id !== $product->id) {
            throw ValidationException::withMessages([
                $errorField => 'The selected variant does not belong to this product.',
            ]);
        }

        $stock = $prelockedStock ?? $this->lockOrCreateStock($outlet, $product, $variant);
        $before = $stock->quantity;
        $after = $before + $delta;

        if ($after < 0) {
            throw ValidationException::withMessages([
                $errorField => $insufficientMessage ?? "Insufficient stock. Available quantity is {$before}.",
            ]);
        }

        $stock->forceFill(['quantity' => $after])->save();

        $normalizedCost = $unitCost !== null && $unitCost !== ''
            ? MoneyMath::fromCents(max(0, MoneyMath::toCents($unitCost)))
            : null;

        $movement = StockMovement::create([
            'business_id' => $outlet->business_id,
            'outlet_id' => $outlet->id,
            'product_id' => $product->id,
            'product_variant_id' => $variant?->id,
            'user_id' => $actor?->id,
            'type' => $type,
            'quantity_change' => $delta,
            'quantity_before' => $before,
            'quantity_after' => $after,
            'unit_cost' => $normalizedCost,
            'reference_type' => $referenceType,
            'reference_id' => $referenceId,
            'reference_code' => $referenceCode,
            'reason' => $reason,
            'notes' => $notes,
            'created_at' => now(),
        ]);

        if ($product->track_stock && $before > $stock->min_stock && $after <= $stock->min_stock) {
            $itemLabel = $variant !== null
                ? "{$product->name} ({$variant->name})"
                : $product->name;

            $businessId = $outlet->business_id;
            $outletName = $outlet->name;
            $minStock = $stock->min_stock;

            DB::afterCommit(static function () use ($businessId, $itemLabel, $outletName, $after, $minStock): void {
                $recipients = BusinessMembership::withoutGlobalScopes()
                    ->with('user')
                    ->where('business_id', $businessId)
                    ->where('status', MembershipStatus::Active->value)
                    ->whereIn('role', [BusinessRole::Owner->value, BusinessRole::Manager->value])
                    ->get();

                foreach ($recipients as $membership) {
                    $membership->user->notify(new BusinessActivityNotification(
                        businessId: $businessId,
                        title: 'Low stock alert',
                        message: "{$itemLabel} at {$outletName} is down to {$after} (minimum {$minStock}).",
                        category: 'inventory',
                        actionUrl: route('inventory.index', ['filter' => 'low_stock'], absolute: false),
                    ));
                }
            });
        }

        return $movement;
    }
}
