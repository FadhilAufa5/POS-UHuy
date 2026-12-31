import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    Banknote,
    Building,
    CheckCircle2,
    Minus,
    Package,
    Plus,
    Receipt,
    Search,
    ShoppingCart,
    Trash2,
    UserPlus,
    X,
} from 'lucide-react';
import { useMemo, useState, type FormEvent, type KeyboardEvent } from 'react';
import { store as storeCustomer } from '@/actions/App/Http/Controllers/CustomerController';
import {
    checkout as checkoutSale,
    index as posIndex,
} from '@/actions/App/Http/Controllers/PosController';
import { index as salesIndex } from '@/actions/App/Http/Controllers/SaleController';
import AppLogoIcon from '@/components/app-logo-icon';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
} from '@/components/ui/sheet';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { formatCurrency, fromCents, toCents } from '@/lib/currency';
import { cn } from '@/lib/utils';
import { dashboard } from '@/routes';

type PosVariant = {
    id: number;
    name: string;
    sku: string;
    barcode: string | null;
    selling_price: number;
    stock: number | null;
};

type PosProduct = {
    id: number;
    category_id: number | null;
    category_name: string | null;
    name: string;
    sku: string;
    barcode: string | null;
    image_url: string | null;
    selling_price: number;
    unit: string;
    track_stock: boolean;
    has_variants: boolean;
    stock: number | null;
    variants: PosVariant[];
};

type CartItem = {
    key: string;
    product_id: number;
    product_variant_id: number | null;
    name: string;
    variant_name: string | null;
    sku: string;
    unit_price_cents: number;
    quantity: number;
    max_stock: number | null;
};

type Props = {
    business: {
        name: string;
        currency: string;
        tax_rate: number;
    };
    outlets: { id: number; name: string; code: string; is_primary: boolean }[];
    activeOutletId: number | null;
    categories: { id: number; name: string }[];
    products: PosProduct[];
    customers: {
        id: number;
        name: string;
        phone: string | null;
        email: string | null;
    }[];
    paymentMethods: { value: 'cash' | 'bank_transfer'; label: string }[];
    canCreateCustomer: boolean;
};

export default function PosIndex({
    business,
    outlets,
    activeOutletId,
    categories,
    products,
    customers,
    paymentMethods,
    canCreateCustomer,
}: Props) {
    const [search, setSearch] = useState('');
    const [selectedCategory, setSelectedCategory] = useState<string>('all');
    const [cart, setCart] = useState<CartItem[]>([]);
    const [variantProduct, setVariantProduct] = useState<PosProduct | null>(
        null,
    );
    const [customerId, setCustomerId] = useState<string>('walk-in');
    const [discountType, setDiscountType] = useState<
        'none' | 'fixed' | 'percent'
    >('none');
    const [discountValue, setDiscountValue] = useState('');
    const [applyTax, setApplyTax] = useState(business.tax_rate > 0);
    const [paymentMethod, setPaymentMethod] = useState<
        'cash' | 'bank_transfer'
    >('cash');
    const [cashReceived, setCashReceived] = useState('');
    const [paymentReference, setPaymentReference] = useState('');
    const [notes, setNotes] = useState('');
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [mobileCartOpen, setMobileCartOpen] = useState(false);
    const [customerModalOpen, setCustomerModalOpen] = useState(false);
    const [processingCheckout, setProcessingCheckout] = useState(false);
    const [checkoutError, setCheckoutError] = useState<string | null>(null);

    const customerForm = useForm({
        name: '',
        phone: '',
        email: '',
        is_active: true,
    });

    const filteredProducts = useMemo(() => {
        const needle = search.trim().toLowerCase();
        return products.filter((product) => {
            if (
                selectedCategory !== 'all' &&
                String(product.category_id ?? '') !== selectedCategory
            ) {
                return false;
            }
            if (!needle) {
                return true;
            }
            const baseMatch =
                product.name.toLowerCase().includes(needle) ||
                product.sku.toLowerCase().includes(needle) ||
                (product.barcode ?? '').toLowerCase().includes(needle);
            const variantMatch = product.variants.some(
                (v) =>
                    v.name.toLowerCase().includes(needle) ||
                    v.sku.toLowerCase().includes(needle) ||
                    (v.barcode ?? '').toLowerCase().includes(needle),
            );
            return baseMatch || variantMatch;
        });
    }, [products, search, selectedCategory]);

    const addItemToCart = (
        product: PosProduct,
        variant: PosVariant | null = null,
    ) => {
        const maxStock = variant ? variant.stock : product.stock;
        if (maxStock !== null && maxStock <= 0) {
            return;
        }
        const key = `${product.id}:${variant?.id ?? 0}`;
        const unitPriceCents = toCents(
            variant ? variant.selling_price : product.selling_price,
        );

        setCart((prev) => {
            const existing = prev.find((item) => item.key === key);
            if (existing) {
                if (
                    existing.max_stock !== null &&
                    existing.quantity >= existing.max_stock
                ) {
                    return prev;
                }
                return prev.map((item) =>
                    item.key === key
                        ? { ...item, quantity: item.quantity + 1 }
                        : item,
                );
            }
            return [
                ...prev,
                {
                    key,
                    product_id: product.id,
                    product_variant_id: variant?.id ?? null,
                    name: product.name,
                    variant_name: variant?.name ?? null,
                    sku: variant ? variant.sku : product.sku,
                    unit_price_cents: unitPriceCents,
                    quantity: 1,
                    max_stock: maxStock,
                },
            ];
        });
        setCheckoutError(null);
    };

    const handleProductClick = (product: PosProduct) => {
        if (product.has_variants) {
            setVariantProduct(product);
            return;
        }
        addItemToCart(product, null);
    };

    const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key !== 'Enter') {
            return;
        }
        event.preventDefault();
        const exact = search.trim().toLowerCase();
        if (!exact) {
            return;
        }
        for (const product of products) {
            if (product.has_variants) {
                const matchedVariant = product.variants.find(
                    (v) =>
                        v.sku.toLowerCase() === exact ||
                        (v.barcode ?? '').toLowerCase() === exact,
                );
                if (matchedVariant) {
                    addItemToCart(product, matchedVariant);
                    setSearch('');
                    return;
                }
            } else if (
                product.sku.toLowerCase() === exact ||
                (product.barcode ?? '').toLowerCase() === exact
            ) {
                addItemToCart(product, null);
                setSearch('');
                return;
            }
        }
        if (
            filteredProducts.length === 1 &&
            !filteredProducts[0].has_variants
        ) {
            addItemToCart(filteredProducts[0], null);
            setSearch('');
        }
    };

    const updateQuantity = (key: string, nextQty: number) => {
        if (nextQty <= 0) {
            setCart((prev) => prev.filter((item) => item.key !== key));
            return;
        }
        setCart((prev) =>
            prev.map((item) => {
                if (item.key !== key) {
                    return item;
                }
                const capped =
                    item.max_stock !== null
                        ? Math.min(nextQty, item.max_stock)
                        : nextQty;
                return { ...item, quantity: capped };
            }),
        );
    };

    const totals = useMemo(() => {
        const subtotalCents = cart.reduce(
            (sum, item) => sum + item.unit_price_cents * item.quantity,
            0,
        );

        let discountCents = 0;
        const parsedDiscount = Number(discountValue) || 0;
        if (discountType === 'fixed') {
            discountCents = Math.min(
                subtotalCents,
                Math.max(0, toCents(parsedDiscount)),
            );
        } else if (discountType === 'percent') {
            const pct = Math.min(100, Math.max(0, parsedDiscount));
            discountCents = Math.round((subtotalCents * pct * 100) / 10000);
        }

        const taxableCents = Math.max(0, subtotalCents - discountCents);
        const taxRate = applyTax ? Math.max(0, business.tax_rate) : 0;
        const taxCents =
            taxRate > 0
                ? Math.round((taxableCents * taxRate * 100) / 10000)
                : 0;
        const grandTotalCents = taxableCents + taxCents;

        const cashReceivedCents =
            paymentMethod === 'cash' ? toCents(cashReceived) : grandTotalCents;
        const changeCents =
            paymentMethod === 'cash' ? cashReceivedCents - grandTotalCents : 0;

        const itemsCount = cart.reduce((sum, item) => sum + item.quantity, 0);

        return {
            subtotalCents,
            discountCents,
            taxRate,
            taxCents,
            grandTotalCents,
            cashReceivedCents,
            changeCents,
            itemsCount,
        };
    }, [
        cart,
        discountType,
        discountValue,
        applyTax,
        business.tax_rate,
        paymentMethod,
        cashReceived,
    ]);

    const canCheckout =
        activeOutletId !== null &&
        cart.length > 0 &&
        (paymentMethod !== 'cash' ||
            totals.cashReceivedCents >= totals.grandTotalCents);

    const handleOutletSwitch = (outletId: string) => {
        setCart([]);
        router.get(posIndex.url(), { outlet_id: outletId });
    };

    const handleQuickCash = (amount: number) => {
        setCashReceived(String(amount));
    };

    const submitCheckout = () => {
        if (!activeOutletId || !canCheckout) {
            return;
        }
        setProcessingCheckout(true);
        setCheckoutError(null);

        router.post(
            checkoutSale.url(),
            {
                outlet_id: activeOutletId,
                customer_id:
                    customerId === 'walk-in' ? null : Number(customerId),
                items: cart.map((item) => ({
                    product_id: item.product_id,
                    product_variant_id: item.product_variant_id,
                    quantity: item.quantity,
                })),
                discount_type: discountType,
                discount_value:
                    discountType === 'none' ? 0 : Number(discountValue) || 0,
                apply_tax: applyTax,
                payment_method: paymentMethod,
                payment_reference:
                    paymentMethod === 'bank_transfer' ? paymentReference : null,
                cash_received:
                    paymentMethod === 'cash'
                        ? fromCents(totals.cashReceivedCents)
                        : null,
                notes,
            },
            {
                onError: (errors) => {
                    const firstError = Object.values(errors)[0];
                    setCheckoutError(
                        typeof firstError === 'string'
                            ? firstError
                            : 'Transaksi tidak dapat diselesaikan.',
                    );
                    setConfirmOpen(false);
                },
                onFinish: () => {
                    setProcessingCheckout(false);
                },
            },
        );
    };

    const handleCreateCustomer = (event: FormEvent) => {
        event.preventDefault();
        customerForm.post(storeCustomer.url(), {
            preserveScroll: true,
            preserveState: true,
            only: ['customers'],
            onSuccess: () => {
                setCustomerModalOpen(false);
                customerForm.reset();
            },
        });
    };

    const exactAmount = fromCents(totals.grandTotalCents);
    const quickAmounts =
        business.currency === 'IDR'
            ? [
                  exactAmount,
                  Math.ceil(exactAmount / 50000) * 50000 || 50000,
                  Math.ceil(exactAmount / 100000) * 100000 || 100000,
              ]
            : [
                  exactAmount,
                  Math.ceil(exactAmount / 10) * 10 || 10,
                  Math.ceil(exactAmount / 50) * 50 || 50,
              ];
    const uniqueQuickAmounts = Array.from(new Set(quickAmounts)).filter(
        (v) => v >= exactAmount && v > 0,
    );

    const cartContent = (
        <div className="flex h-full flex-col bg-card">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <div className="flex items-center gap-2">
                    <ShoppingCart className="size-4 text-foreground" />
                    <h2 className="text-sm font-semibold">Pesanan saat ini</h2>
                    {totals.itemsCount > 0 && (
                        <Badge
                            variant="secondary"
                            className="px-1.5 py-0 text-[11px] tabular-nums"
                        >
                            {totals.itemsCount}
                        </Badge>
                    )}
                </div>
                {cart.length > 0 && (
                    <button
                        type="button"
                        onClick={() => setCart([])}
                        className="text-xs text-muted-foreground hover:text-destructive-foreground"
                    >
                        Kosongkan
                    </button>
                )}
            </div>

            <div className="border-b border-border px-4 py-2.5">
                <div className="flex items-center gap-2">
                    <Select value={customerId} onValueChange={setCustomerId}>
                        <SelectTrigger className="h-9 flex-1">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="walk-in">
                                Pelanggan Umum
                            </SelectItem>
                            {customers.map((customer) => (
                                <SelectItem
                                    key={customer.id}
                                    value={String(customer.id)}
                                >
                                    {customer.name}
                                    {customer.phone
                                        ? ` (${customer.phone})`
                                        : ''}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    {canCreateCustomer && (
                        <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="size-9 shrink-0"
                            onClick={() => setCustomerModalOpen(true)}
                            aria-label="Tambah pelanggan baru"
                        >
                            <UserPlus className="size-4" />
                        </Button>
                    )}
                </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-2">
                {cart.length === 0 ? (
                    <div className="flex h-full min-h-40 flex-col items-center justify-center text-center">
                        <ShoppingCart className="mb-2 size-6 text-muted-foreground/50" />
                        <p className="text-sm font-medium text-foreground">
                            Keranjang kosong
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            Pilih produk atau pindai barcode untuk memulai.
                        </p>
                    </div>
                ) : (
                    <ul className="divide-y divide-border">
                        {cart.map((item) => (
                            <li
                                key={item.key}
                                className="flex items-start justify-between gap-3 py-3"
                            >
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-medium text-foreground">
                                        {item.name}
                                    </p>
                                    <p className="truncate text-xs text-muted-foreground">
                                        {item.variant_name
                                            ? `${item.variant_name} · `
                                            : ''}
                                        {formatCurrency(
                                            fromCents(item.unit_price_cents),
                                            business.currency,
                                        )}
                                    </p>
                                    <div className="mt-2 flex items-center gap-1.5">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="icon"
                                            className="size-7"
                                            onClick={() =>
                                                updateQuantity(
                                                    item.key,
                                                    item.quantity - 1,
                                                )
                                            }
                                            aria-label={`Kurangi jumlah ${item.name}`}
                                        >
                                            <Minus className="size-3" />
                                        </Button>
                                        <span className="w-8 text-center text-sm font-medium tabular-nums">
                                            {item.quantity}
                                        </span>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="icon"
                                            className="size-7"
                                            disabled={
                                                item.max_stock !== null &&
                                                item.quantity >= item.max_stock
                                            }
                                            onClick={() =>
                                                updateQuantity(
                                                    item.key,
                                                    item.quantity + 1,
                                                )
                                            }
                                            aria-label={`Tambah jumlah ${item.name}`}
                                        >
                                            <Plus className="size-3" />
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            className="ml-1 size-7 text-muted-foreground hover:text-destructive-foreground"
                                            onClick={() =>
                                                updateQuantity(item.key, 0)
                                            }
                                            aria-label={`Hapus ${item.name}`}
                                        >
                                            <Trash2 className="size-3.5" />
                                        </Button>
                                    </div>
                                </div>
                                <p className="shrink-0 text-sm font-semibold tabular-nums">
                                    {formatCurrency(
                                        fromCents(
                                            item.unit_price_cents *
                                                item.quantity,
                                        ),
                                        business.currency,
                                    )}
                                </p>
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            <div className="space-y-3 border-t border-border bg-muted/20 p-4">
                {checkoutError && (
                    <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive-foreground">
                        {checkoutError}
                    </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                    <Select
                        value={discountType}
                        onValueChange={(value) => {
                            setDiscountType(
                                value as 'none' | 'fixed' | 'percent',
                            );
                            if (value === 'none') {
                                setDiscountValue('');
                            }
                        }}
                    >
                        <SelectTrigger className="h-8 bg-card text-xs">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="none">Tanpa diskon</SelectItem>
                            <SelectItem value="percent">Diskon %</SelectItem>
                            <SelectItem value="fixed">
                                Diskon ({business.currency})
                            </SelectItem>
                        </SelectContent>
                    </Select>

                    {discountType !== 'none' ? (
                        <Input
                            type="number"
                            min="0"
                            step="0.01"
                            value={discountValue}
                            onChange={(event) =>
                                setDiscountValue(event.target.value)
                            }
                            placeholder={
                                discountType === 'percent' ? '10' : '5000'
                            }
                            className="h-8 bg-card text-right text-xs tabular-nums"
                        />
                    ) : (
                        <div className="flex items-center justify-end gap-2">
                            <Checkbox
                                id="pos-apply-tax"
                                checked={applyTax}
                                disabled={business.tax_rate <= 0}
                                onCheckedChange={(checked) =>
                                    setApplyTax(checked === true)
                                }
                            />
                            <Label
                                htmlFor="pos-apply-tax"
                                className="cursor-pointer text-xs font-normal text-muted-foreground"
                            >
                                Pajak {business.tax_rate}%
                            </Label>
                        </div>
                    )}
                </div>

                {discountType !== 'none' && business.tax_rate > 0 && (
                    <div className="flex items-center justify-end gap-2">
                        <Checkbox
                            id="pos-apply-tax-2"
                            checked={applyTax}
                            onCheckedChange={(checked) =>
                                setApplyTax(checked === true)
                            }
                        />
                        <Label
                            htmlFor="pos-apply-tax-2"
                            className="cursor-pointer text-xs font-normal text-muted-foreground"
                        >
                            Terapkan pajak ({business.tax_rate}%)
                        </Label>
                    </div>
                )}

                <div className="space-y-1 text-xs">
                    <div className="flex justify-between text-muted-foreground">
                        <span>Subtotal</span>
                        <span className="tabular-nums">
                            {formatCurrency(
                                fromCents(totals.subtotalCents),
                                business.currency,
                            )}
                        </span>
                    </div>
                    {totals.discountCents > 0 && (
                        <div className="flex justify-between text-muted-foreground">
                            <span>Diskon</span>
                            <span className="tabular-nums">
                                -
                                {formatCurrency(
                                    fromCents(totals.discountCents),
                                    business.currency,
                                )}
                            </span>
                        </div>
                    )}
                    {totals.taxCents > 0 && (
                        <div className="flex justify-between text-muted-foreground">
                            <span>Pajak ({totals.taxRate}%)</span>
                            <span className="tabular-nums">
                                {formatCurrency(
                                    fromCents(totals.taxCents),
                                    business.currency,
                                )}
                            </span>
                        </div>
                    )}
                    <div className="flex justify-between border-t border-border pt-2 text-base font-semibold text-foreground">
                        <span>Total akhir</span>
                        <span
                            className="tabular-nums"
                            data-test="pos-grand-total"
                        >
                            {formatCurrency(
                                fromCents(totals.grandTotalCents),
                                business.currency,
                            )}
                        </span>
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                    {paymentMethods.map((method) => (
                        <button
                            key={method.value}
                            type="button"
                            onClick={() => setPaymentMethod(method.value)}
                            className={cn(
                                'flex h-9 items-center justify-center gap-1.5 rounded-md border text-xs font-medium transition-colors',
                                paymentMethod === method.value
                                    ? 'border-primary bg-primary text-primary-foreground'
                                    : 'border-border bg-card text-foreground hover:bg-muted',
                            )}
                        >
                            {method.value === 'cash' ? (
                                <Banknote className="size-3.5" />
                            ) : (
                                <Building className="size-3.5" />
                            )}
                            {method.label}
                        </button>
                    ))}
                </div>

                {paymentMethod === 'cash' ? (
                    <div className="space-y-2">
                        <div className="grid gap-1">
                            <Label
                                htmlFor="pos-cash-received"
                                className="text-xs text-muted-foreground"
                            >
                                Uang diterima
                            </Label>
                            <Input
                                id="pos-cash-received"
                                type="number"
                                min="0"
                                step="0.01"
                                value={cashReceived}
                                onChange={(event) =>
                                    setCashReceived(event.target.value)
                                }
                                placeholder={String(exactAmount)}
                                className="h-9 bg-card text-right text-sm font-medium tabular-nums"
                            />
                        </div>
                        {uniqueQuickAmounts.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                                {uniqueQuickAmounts.map((amount) => (
                                    <button
                                        key={amount}
                                        type="button"
                                        onClick={() => handleQuickCash(amount)}
                                        className="rounded-md border border-border bg-card px-2 py-1 text-[11px] font-medium text-muted-foreground tabular-nums hover:border-foreground/40 hover:text-foreground"
                                    >
                                        {amount === exactAmount
                                            ? 'Uang pas'
                                            : formatCurrency(
                                                  amount,
                                                  business.currency,
                                              )}
                                    </button>
                                ))}
                            </div>
                        )}
                        <div className="flex justify-between text-xs font-medium">
                            <span className="text-muted-foreground">
                                Kembalian
                            </span>
                            <span
                                className={cn(
                                    'tabular-nums',
                                    totals.changeCents < 0
                                        ? 'text-destructive-foreground'
                                        : 'text-emerald-700 dark:text-emerald-400',
                                )}
                            >
                                {formatCurrency(
                                    fromCents(Math.max(0, totals.changeCents)),
                                    business.currency,
                                )}
                            </span>
                        </div>
                    </div>
                ) : (
                    <div className="grid gap-1">
                        <Label
                            htmlFor="pos-transfer-ref"
                            className="text-xs text-muted-foreground"
                        >
                            Referensi bank / transfer
                        </Label>
                        <Input
                            id="pos-transfer-ref"
                            value={paymentReference}
                            onChange={(event) =>
                                setPaymentReference(event.target.value)
                            }
                            placeholder="cth. BCA #882104"
                            className="h-9 bg-card text-sm"
                        />
                    </div>
                )}

                <Button
                    type="button"
                    size="lg"
                    className="w-full"
                    disabled={!canCheckout || processingCheckout}
                    onClick={() => setConfirmOpen(true)}
                    data-test="pos-charge-button"
                >
                    Bayar{' '}
                    {formatCurrency(
                        fromCents(totals.grandTotalCents),
                        business.currency,
                    )}
                </Button>
            </div>
        </div>
    );

    return (
        <>
            <Head title="Kasir (POS)" />
            <div className="flex h-svh flex-col overflow-hidden bg-background text-foreground">
                <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border bg-card px-4">
                    <div className="flex min-w-0 items-center gap-3">
                        <Button variant="ghost" size="sm" asChild>
                            <Link href={dashboard()}>
                                <ArrowLeft className="size-4" />
                                <span className="hidden sm:inline">
                                    Kembali
                                </span>
                            </Link>
                        </Button>
                        <div className="hidden h-5 w-px bg-border sm:block" />
                        <div className="flex min-w-0 items-center gap-2">
                            <div className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
                                <AppLogoIcon className="size-4" />
                            </div>
                            <span className="truncate text-sm font-semibold">
                                {business.name}
                            </span>
                        </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                        {outlets.length > 0 && (
                            <Select
                                value={
                                    activeOutletId ? String(activeOutletId) : ''
                                }
                                onValueChange={handleOutletSwitch}
                            >
                                <SelectTrigger className="h-8 w-36 text-xs sm:w-48">
                                    <SelectValue placeholder="Pilih outlet" />
                                </SelectTrigger>
                                <SelectContent>
                                    {outlets.map((outlet) => (
                                        <SelectItem
                                            key={outlet.id}
                                            value={String(outlet.id)}
                                        >
                                            {outlet.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        )}
                        <Button
                            variant="outline"
                            size="sm"
                            className="hidden sm:inline-flex"
                            asChild
                        >
                            <Link href={salesIndex.url()}>
                                <Receipt className="size-3.5" />
                                Penjualan
                            </Link>
                        </Button>
                    </div>
                </header>

                <div className="flex min-h-0 flex-1 overflow-hidden">
                    <section className="flex min-w-0 flex-1 flex-col overflow-hidden">
                        <div className="space-y-3 border-b border-border bg-card/70 px-4 py-3">
                            <div className="relative">
                                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    value={search}
                                    onChange={(event) =>
                                        setSearch(event.target.value)
                                    }
                                    onKeyDown={handleSearchKeyDown}
                                    placeholder="Cari nama produk, SKU, atau pindai barcode (Enter untuk tambah)..."
                                    className="h-10 bg-card pr-9 pl-9"
                                    autoFocus
                                />
                                {search && (
                                    <button
                                        type="button"
                                        onClick={() => setSearch('')}
                                        className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                    >
                                        <X className="size-4" />
                                    </button>
                                )}
                            </div>

                            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                                <button
                                    type="button"
                                    onClick={() => setSelectedCategory('all')}
                                    className={cn(
                                        'shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                                        selectedCategory === 'all'
                                            ? 'border-primary bg-primary text-primary-foreground'
                                            : 'border-border bg-card text-muted-foreground hover:text-foreground',
                                    )}
                                >
                                    Semua barang
                                </button>
                                {categories.map((category) => (
                                    <button
                                        key={category.id}
                                        type="button"
                                        onClick={() =>
                                            setSelectedCategory(
                                                String(category.id),
                                            )
                                        }
                                        className={cn(
                                            'shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                                            selectedCategory ===
                                                String(category.id)
                                                ? 'border-primary bg-primary text-primary-foreground'
                                                : 'border-border bg-card text-muted-foreground hover:text-foreground',
                                        )}
                                    >
                                        {category.name}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="flex-1 overflow-y-auto p-4 pb-24 lg:pb-4">
                            {filteredProducts.length === 0 ? (
                                <div className="flex h-full min-h-60 flex-col items-center justify-center rounded-lg border border-dashed border-border bg-card p-8 text-center">
                                    <Package className="mb-2 size-6 text-muted-foreground/60" />
                                    <p className="text-sm font-medium">
                                        Produk tidak ditemukan
                                    </p>
                                    <p className="mt-0.5 text-xs text-muted-foreground">
                                        Coba kata kunci atau kategori lain.
                                    </p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
                                    {filteredProducts.map((product) => {
                                        const isOutOfStock =
                                            !product.has_variants &&
                                            product.stock !== null &&
                                            product.stock <= 0;
                                        return (
                                            <button
                                                key={product.id}
                                                type="button"
                                                disabled={isOutOfStock}
                                                onClick={() =>
                                                    handleProductClick(product)
                                                }
                                                className={cn(
                                                    'flex flex-col overflow-hidden rounded-lg border border-border bg-card text-left transition-colors',
                                                    isOutOfStock
                                                        ? 'cursor-not-allowed opacity-55'
                                                        : 'cursor-pointer hover:border-foreground/40 hover:bg-muted/20 active:scale-[0.99]',
                                                )}
                                                data-test={`pos-product-${product.sku}`}
                                            >
                                                <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden bg-muted/40">
                                                    {product.image_url ? (
                                                        <img
                                                            src={
                                                                product.image_url
                                                            }
                                                            alt={product.name}
                                                            className="size-full object-cover"
                                                        />
                                                    ) : (
                                                        <Package className="size-6 text-muted-foreground/40" />
                                                    )}
                                                    {product.has_variants ? (
                                                        <Badge
                                                            variant="secondary"
                                                            className="absolute right-2 bottom-2 px-1.5 py-0 text-[10px]"
                                                        >
                                                            {
                                                                product.variants
                                                                    .length
                                                            }{' '}
                                                            opsi
                                                        </Badge>
                                                    ) : (
                                                        product.stock !==
                                                            null && (
                                                            <span
                                                                className={cn(
                                                                    'absolute right-2 bottom-2 rounded-full px-2 py-0.5 text-[10px] font-medium tabular-nums',
                                                                    product.stock <=
                                                                        0
                                                                        ? 'bg-destructive text-white'
                                                                        : 'bg-background/90 text-foreground',
                                                                )}
                                                            >
                                                                {product.stock}{' '}
                                                                tersisa
                                                            </span>
                                                        )
                                                    )}
                                                </div>
                                                <div className="flex flex-1 flex-col justify-between gap-1 p-2.5">
                                                    <p className="line-clamp-2 text-xs leading-snug font-medium text-foreground">
                                                        {product.name}
                                                    </p>
                                                    <p className="text-sm font-semibold text-foreground tabular-nums">
                                                        {product.has_variants
                                                            ? `Mulai ${formatCurrency(
                                                                  Math.min(
                                                                      ...product.variants.map(
                                                                          (v) =>
                                                                              v.selling_price,
                                                                      ),
                                                                  ),
                                                                  business.currency,
                                                              )}`
                                                            : formatCurrency(
                                                                  product.selling_price,
                                                                  business.currency,
                                                              )}
                                                    </p>
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </section>

                    <aside className="hidden w-96 shrink-0 border-l border-border lg:block xl:w-[400px]">
                        {cartContent}
                    </aside>
                </div>

                {/* Mobile sticky cart summary bar */}
                <div className="fixed right-0 bottom-0 left-0 border-t border-border bg-card p-3 shadow-lg lg:hidden">
                    <Button
                        type="button"
                        className="w-full justify-between"
                        onClick={() => setMobileCartOpen(true)}
                    >
                        <span className="flex items-center gap-2">
                            <ShoppingCart className="size-4" />
                            <span>{totals.itemsCount} barang</span>
                        </span>
                        <span className="font-semibold tabular-nums">
                            {formatCurrency(
                                fromCents(totals.grandTotalCents),
                                business.currency,
                            )}
                        </span>
                    </Button>
                </div>
            </div>

            <Sheet open={mobileCartOpen} onOpenChange={setMobileCartOpen}>
                <SheetContent side="right" className="w-full p-0 sm:max-w-md">
                    <SheetHeader className="sr-only">
                        <SheetTitle>Keranjang belanja</SheetTitle>
                    </SheetHeader>
                    {cartContent}
                </SheetContent>
            </Sheet>

            {/* Variant Picker Dialog */}
            <Dialog
                open={variantProduct !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setVariantProduct(null);
                    }
                }}
            >
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>{variantProduct?.name}</DialogTitle>
                        <DialogDescription>
                            Pilih varian untuk ditambahkan ke keranjang.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-2">
                        {variantProduct?.variants.map((variant) => {
                            const outOfStock =
                                variant.stock !== null && variant.stock <= 0;
                            return (
                                <button
                                    key={variant.id}
                                    type="button"
                                    disabled={outOfStock}
                                    onClick={() => {
                                        addItemToCart(variantProduct, variant);
                                        setVariantProduct(null);
                                    }}
                                    className={cn(
                                        'flex items-center justify-between rounded-lg border border-border px-4 py-3 text-left transition-colors',
                                        outOfStock
                                            ? 'cursor-not-allowed opacity-50'
                                            : 'cursor-pointer hover:border-foreground/40 hover:bg-muted/40',
                                    )}
                                >
                                    <div>
                                        <p className="text-sm font-medium">
                                            {variant.name}
                                        </p>
                                        <p className="font-mono text-xs text-muted-foreground">
                                            {variant.sku}
                                            {variant.stock !== null
                                                ? ` · ${variant.stock} tersedia`
                                                : ''}
                                        </p>
                                    </div>
                                    <span className="text-sm font-semibold tabular-nums">
                                        {formatCurrency(
                                            variant.selling_price,
                                            business.currency,
                                        )}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </DialogContent>
            </Dialog>

            {/* Checkout Confirmation Dialog */}
            <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <CheckCircle2 className="size-5 text-foreground" />
                            Konfirmasi pembayaran
                        </DialogTitle>
                        <DialogDescription>
                            Periksa detail pembayaran sebelum menyelesaikan
                            transaksi ini.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-3 text-sm">
                        <div className="space-y-1.5 rounded-lg border border-border bg-muted/30 p-3">
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">
                                    Jumlah barang
                                </span>
                                <span className="tabular-nums">
                                    {totals.itemsCount}
                                </span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">
                                    Total akhir
                                </span>
                                <span className="font-semibold tabular-nums">
                                    {formatCurrency(
                                        fromCents(totals.grandTotalCents),
                                        business.currency,
                                    )}
                                </span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">
                                    Metode pembayaran
                                </span>
                                <span className="font-medium">
                                    {paymentMethod === 'cash'
                                        ? 'Tunai'
                                        : 'Transfer Bank'}
                                </span>
                            </div>
                            {paymentMethod === 'cash' && (
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">
                                        Kembalian
                                    </span>
                                    <span className="font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                                        {formatCurrency(
                                            fromCents(totals.changeCents),
                                            business.currency,
                                        )}
                                    </span>
                                </div>
                            )}
                        </div>
                        <div className="grid gap-1.5">
                            <Label htmlFor="checkout-notes">
                                Catatan struk (opsional)
                            </Label>
                            <Textarea
                                id="checkout-notes"
                                value={notes}
                                onChange={(event) =>
                                    setNotes(event.target.value)
                                }
                                rows={2}
                                placeholder="Catatan terima kasih atau nomor pesanan..."
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setConfirmOpen(false)}
                            disabled={processingCheckout}
                        >
                            Kembali
                        </Button>
                        <Button
                            type="button"
                            disabled={processingCheckout}
                            onClick={submitCheckout}
                            data-test="pos-confirm-checkout-button"
                        >
                            {processingCheckout && <Spinner />}
                            Selesaikan transaksi
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Quick-Add Customer Dialog */}
            <Dialog
                open={customerModalOpen}
                onOpenChange={setCustomerModalOpen}
            >
                <DialogContent className="sm:max-w-sm">
                    <DialogHeader>
                        <DialogTitle>Tambah pelanggan cepat</DialogTitle>
                        <DialogDescription>
                            Tambahkan pelanggan tanpa mengosongkan keranjang
                            saat ini.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleCreateCustomer} className="space-y-3">
                        <div className="grid gap-1.5">
                            <Label htmlFor="quick-cust-name">Nama</Label>
                            <Input
                                id="quick-cust-name"
                                value={customerForm.data.name}
                                onChange={(event) =>
                                    customerForm.setData(
                                        'name',
                                        event.target.value,
                                    )
                                }
                                required
                            />
                            <InputError message={customerForm.errors.name} />
                        </div>
                        <div className="grid gap-1.5">
                            <Label htmlFor="quick-cust-phone">Telepon</Label>
                            <Input
                                id="quick-cust-phone"
                                value={customerForm.data.phone}
                                onChange={(event) =>
                                    customerForm.setData(
                                        'phone',
                                        event.target.value,
                                    )
                                }
                            />
                        </div>
                        <div className="grid gap-1.5">
                            <Label htmlFor="quick-cust-email">Email</Label>
                            <Input
                                id="quick-cust-email"
                                type="email"
                                value={customerForm.data.email}
                                onChange={(event) =>
                                    customerForm.setData(
                                        'email',
                                        event.target.value,
                                    )
                                }
                            />
                        </div>
                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setCustomerModalOpen(false)}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={customerForm.processing}
                            >
                                {customerForm.processing && <Spinner />}
                                Simpan
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}
