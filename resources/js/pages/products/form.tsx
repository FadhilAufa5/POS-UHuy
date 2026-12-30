import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft, ImagePlus, Plus, Trash2, X } from 'lucide-react';
import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
    index as productsIndex,
    store as storeProduct,
    update as updateProduct,
} from '@/actions/App/Http/Controllers/ProductController';
import InputError from '@/components/input-error';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { dashboard } from '@/routes';

type VariantInput = {
    id?: number | null;
    name: string;
    sku: string;
    barcode: string;
    cost_price: string;
    selling_price: string;
    min_stock: number;
    is_active: boolean;
};

type ExistingProduct = {
    id: number;
    category_id: number | null;
    name: string;
    sku: string;
    barcode: string;
    description: string;
    image_url: string | null;
    cost_price: string;
    selling_price: string;
    unit: string;
    status: 'active' | 'draft' | 'archived';
    track_stock: boolean;
    has_variants: boolean;
    min_stock: number;
    variants: VariantInput[];
};

type Props = {
    mode: 'create' | 'edit';
    product: ExistingProduct | null;
    categories: { id: number; name: string }[];
    outlets: { id: number; name: string; code: string; is_primary: boolean }[];
    currency: string;
    units: string[];
};

export default function ProductForm({
    mode,
    product,
    categories,
    outlets,
    currency,
    units,
}: Props) {
    const isEdit = mode === 'edit' && product !== null;
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(
        product?.image_url ?? null,
    );

    const form = useForm<{
        _method?: string;
        category_id: string;
        name: string;
        sku: string;
        barcode: string;
        description: string;
        image: File | null;
        remove_image: boolean;
        cost_price: string;
        selling_price: string;
        unit: string;
        status: 'active' | 'draft' | 'archived';
        track_stock: boolean;
        min_stock: number;
        has_variants: boolean;
        variants: VariantInput[];
        initial_stock: string;
        initial_outlet_id: string;
    }>({
        ...(isEdit ? { _method: 'PATCH' } : {}),
        category_id: product?.category_id
            ? String(product.category_id)
            : 'none',
        name: product?.name ?? '',
        sku: product?.sku ?? '',
        barcode: product?.barcode ?? '',
        description: product?.description ?? '',
        image: null,
        remove_image: false,
        cost_price: product?.cost_price ?? '0',
        selling_price: product?.selling_price ?? '0',
        unit: product?.unit ?? 'pcs',
        status: product?.status ?? 'active',
        track_stock: product?.track_stock ?? true,
        min_stock: product?.min_stock ?? 5,
        has_variants: product?.has_variants ?? false,
        variants: product?.variants ?? [],
        initial_stock: '0',
        initial_outlet_id: outlets[0] ? String(outlets[0].id) : '',
    });

    const handleImageChange = (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0] ?? null;
        form.setData('image', file);
        form.setData('remove_image', false);
        if (file) {
            setPreviewUrl(URL.createObjectURL(file));
        }
    };

    const handleRemoveImage = () => {
        form.setData('image', null);
        form.setData('remove_image', true);
        setPreviewUrl(null);
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const addVariant = () => {
        const suffix = form.data.variants.length + 1;
        form.setData('variants', [
            ...form.data.variants,
            {
                id: null,
                name: '',
                sku: form.data.sku ? `${form.data.sku}-V${suffix}` : '',
                barcode: '',
                cost_price: form.data.cost_price || '0',
                selling_price: form.data.selling_price || '0',
                min_stock: form.data.min_stock,
                is_active: true,
            },
        ]);
    };

    const updateVariant = <K extends keyof VariantInput>(
        index: number,
        key: K,
        value: VariantInput[K],
    ) => {
        const next = form.data.variants.map((variant, i) =>
            i === index ? { ...variant, [key]: value } : variant,
        );
        form.setData('variants', next);
    };

    const removeVariant = (index: number) => {
        form.setData(
            'variants',
            form.data.variants.filter((_, i) => i !== index),
        );
    };

    const handleSubmit = (event: FormEvent) => {
        event.preventDefault();
        const url = isEdit
            ? updateProduct.url({ product: product.id })
            : storeProduct.url();

        form.post(url, {
            forceFormData: true,
            preserveScroll: true,
        });
    };

    const errorBag = form.errors as Record<string, string | undefined>;

    return (
        <>
            <Head title={isEdit ? `Edit ${product.name}` : 'Add product'} />
            <div className="flex flex-1 flex-col gap-6 px-4 py-6 md:px-6">
                <PageHeader
                    title={isEdit ? `Edit ${product.name}` : 'Add product'}
                    description="Configure product details, pricing, stock rules, and optional variants."
                    actions={
                        <Button variant="outline" size="sm" asChild>
                            <Link href={productsIndex.url()}>
                                <ArrowLeft className="size-3.5" />
                                Back to products
                            </Link>
                        </Button>
                    }
                />

                <form
                    onSubmit={handleSubmit}
                    className="grid gap-6 lg:grid-cols-12"
                >
                    <div className="space-y-6 lg:col-span-8">
                        <section className="space-y-4 rounded-lg border border-border bg-card p-5">
                            <h2 className="text-sm font-semibold text-foreground">
                                Basic information
                            </h2>

                            <div className="grid gap-2">
                                <Label htmlFor="prod-name">Product name</Label>
                                <Input
                                    id="prod-name"
                                    value={form.data.name}
                                    onChange={(event) =>
                                        form.setData('name', event.target.value)
                                    }
                                    placeholder="e.g. Cold Brew Bottle 250ml"
                                    required
                                />
                                <InputError message={form.errors.name} />
                            </div>

                            <div className="grid gap-4 sm:grid-cols-3">
                                <div className="grid gap-2">
                                    <Label htmlFor="prod-sku">SKU</Label>
                                    <Input
                                        id="prod-sku"
                                        value={form.data.sku}
                                        onChange={(event) =>
                                            form.setData(
                                                'sku',
                                                event.target.value.toUpperCase(),
                                            )
                                        }
                                        placeholder="BEV-001"
                                        className="font-mono uppercase"
                                        required
                                    />
                                    <InputError message={form.errors.sku} />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="prod-barcode">
                                        Barcode{' '}
                                        <span className="text-muted-foreground">
                                            (optional)
                                        </span>
                                    </Label>
                                    <Input
                                        id="prod-barcode"
                                        value={form.data.barcode}
                                        onChange={(event) =>
                                            form.setData(
                                                'barcode',
                                                event.target.value,
                                            )
                                        }
                                        placeholder="8991234567001"
                                        className="font-mono"
                                    />
                                    <InputError message={form.errors.barcode} />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="prod-unit">Unit</Label>
                                    <Select
                                        value={form.data.unit}
                                        onValueChange={(value) =>
                                            form.setData('unit', value)
                                        }
                                    >
                                        <SelectTrigger
                                            id="prod-unit"
                                            className="w-full"
                                        >
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {units.map((unit) => (
                                                <SelectItem
                                                    key={unit}
                                                    value={unit}
                                                >
                                                    {unit}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <InputError message={form.errors.unit} />
                                </div>
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="prod-desc">
                                    Description{' '}
                                    <span className="text-muted-foreground">
                                        (optional)
                                    </span>
                                </Label>
                                <Textarea
                                    id="prod-desc"
                                    value={form.data.description}
                                    onChange={(event) =>
                                        form.setData(
                                            'description',
                                            event.target.value,
                                        )
                                    }
                                    rows={3}
                                    placeholder="Short details shown to staff..."
                                />
                                <InputError message={form.errors.description} />
                            </div>
                        </section>

                        <section className="space-y-4 rounded-lg border border-border bg-card p-5">
                            <div className="flex items-center justify-between gap-2">
                                <h2 className="text-sm font-semibold text-foreground">
                                    Pricing ({currency})
                                </h2>
                            </div>
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="grid gap-2">
                                    <Label htmlFor="prod-cost">
                                        Cost price
                                    </Label>
                                    <Input
                                        id="prod-cost"
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={form.data.cost_price}
                                        onChange={(event) =>
                                            form.setData(
                                                'cost_price',
                                                event.target.value,
                                            )
                                        }
                                        className="tabular-nums"
                                        required
                                    />
                                    <InputError
                                        message={form.errors.cost_price}
                                    />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="prod-price">
                                        Selling price
                                    </Label>
                                    <Input
                                        id="prod-price"
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={form.data.selling_price}
                                        onChange={(event) =>
                                            form.setData(
                                                'selling_price',
                                                event.target.value,
                                            )
                                        }
                                        className="tabular-nums"
                                        required
                                    />
                                    <InputError
                                        message={form.errors.selling_price}
                                    />
                                </div>
                            </div>
                        </section>

                        <section className="space-y-4 rounded-lg border border-border bg-card p-5">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div className="flex items-center gap-2.5">
                                    <Checkbox
                                        id="prod-has-variants"
                                        checked={form.data.has_variants}
                                        onCheckedChange={(checked) => {
                                            const enabled = checked === true;
                                            form.setData(
                                                'has_variants',
                                                enabled,
                                            );
                                            if (
                                                enabled &&
                                                form.data.variants.length === 0
                                            ) {
                                                addVariant();
                                            }
                                        }}
                                    />
                                    <Label
                                        htmlFor="prod-has-variants"
                                        className="cursor-pointer font-semibold"
                                    >
                                        This product has variants
                                    </Label>
                                </div>
                                {form.data.has_variants && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={addVariant}
                                    >
                                        <Plus className="size-3.5" />
                                        Add variant
                                    </Button>
                                )}
                            </div>
                            <InputError message={form.errors.variants} />

                            {form.data.has_variants && (
                                <div className="space-y-3">
                                    {form.data.variants.map(
                                        (variant, index) => (
                                            <div
                                                key={
                                                    variant.id ?? `new-${index}`
                                                }
                                                className="space-y-3 rounded-lg border border-border bg-muted/25 p-3.5"
                                            >
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="text-xs font-medium text-muted-foreground">
                                                        Variant #{index + 1}
                                                    </span>
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon"
                                                        className="size-7 text-muted-foreground hover:text-destructive"
                                                        onClick={() =>
                                                            removeVariant(index)
                                                        }
                                                    >
                                                        <Trash2 className="size-3.5" />
                                                    </Button>
                                                </div>
                                                <div className="grid gap-3 sm:grid-cols-3">
                                                    <div className="grid gap-1.5">
                                                        <Label className="text-xs">
                                                            Name
                                                        </Label>
                                                        <Input
                                                            value={variant.name}
                                                            onChange={(event) =>
                                                                updateVariant(
                                                                    index,
                                                                    'name',
                                                                    event.target
                                                                        .value,
                                                                )
                                                            }
                                                            placeholder="e.g. 500g Bag"
                                                            required
                                                        />
                                                        <InputError
                                                            message={
                                                                errorBag[
                                                                    `variants.${index}.name`
                                                                ]
                                                            }
                                                        />
                                                    </div>
                                                    <div className="grid gap-1.5">
                                                        <Label className="text-xs">
                                                            SKU
                                                        </Label>
                                                        <Input
                                                            value={variant.sku}
                                                            onChange={(event) =>
                                                                updateVariant(
                                                                    index,
                                                                    'sku',
                                                                    event.target.value.toUpperCase(),
                                                                )
                                                            }
                                                            className="font-mono uppercase"
                                                            required
                                                        />
                                                        <InputError
                                                            message={
                                                                errorBag[
                                                                    `variants.${index}.sku`
                                                                ]
                                                            }
                                                        />
                                                    </div>
                                                    <div className="grid gap-1.5">
                                                        <Label className="text-xs">
                                                            Barcode
                                                        </Label>
                                                        <Input
                                                            value={
                                                                variant.barcode
                                                            }
                                                            onChange={(event) =>
                                                                updateVariant(
                                                                    index,
                                                                    'barcode',
                                                                    event.target
                                                                        .value,
                                                                )
                                                            }
                                                            className="font-mono"
                                                        />
                                                    </div>
                                                </div>
                                                <div className="grid gap-3 sm:grid-cols-3">
                                                    <div className="grid gap-1.5">
                                                        <Label className="text-xs">
                                                            Cost price
                                                        </Label>
                                                        <Input
                                                            type="number"
                                                            min="0"
                                                            step="0.01"
                                                            value={
                                                                variant.cost_price
                                                            }
                                                            onChange={(event) =>
                                                                updateVariant(
                                                                    index,
                                                                    'cost_price',
                                                                    event.target
                                                                        .value,
                                                                )
                                                            }
                                                            className="tabular-nums"
                                                            required
                                                        />
                                                    </div>
                                                    <div className="grid gap-1.5">
                                                        <Label className="text-xs">
                                                            Selling price
                                                        </Label>
                                                        <Input
                                                            type="number"
                                                            min="0"
                                                            step="0.01"
                                                            value={
                                                                variant.selling_price
                                                            }
                                                            onChange={(event) =>
                                                                updateVariant(
                                                                    index,
                                                                    'selling_price',
                                                                    event.target
                                                                        .value,
                                                                )
                                                            }
                                                            className="tabular-nums"
                                                            required
                                                        />
                                                    </div>
                                                    <div className="grid gap-1.5">
                                                        <Label className="text-xs">
                                                            Min stock
                                                        </Label>
                                                        <Input
                                                            type="number"
                                                            min="0"
                                                            value={
                                                                variant.min_stock
                                                            }
                                                            onChange={(event) =>
                                                                updateVariant(
                                                                    index,
                                                                    'min_stock',
                                                                    Number(
                                                                        event
                                                                            .target
                                                                            .value,
                                                                    ),
                                                                )
                                                            }
                                                            className="tabular-nums"
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        ),
                                    )}
                                </div>
                            )}
                        </section>
                    </div>

                    <div className="space-y-6 lg:col-span-4">
                        <section className="space-y-4 rounded-lg border border-border bg-card p-5">
                            <h2 className="text-sm font-semibold text-foreground">
                                Organization &amp; status
                            </h2>

                            <div className="grid gap-2">
                                <Label htmlFor="prod-status">Status</Label>
                                <Select
                                    value={form.data.status}
                                    onValueChange={(value) =>
                                        form.setData(
                                            'status',
                                            value as
                                                | 'active'
                                                | 'draft'
                                                | 'archived',
                                        )
                                    }
                                >
                                    <SelectTrigger
                                        id="prod-status"
                                        className="w-full"
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="active">
                                            Active
                                        </SelectItem>
                                        <SelectItem value="draft">
                                            Draft
                                        </SelectItem>
                                        {isEdit && (
                                            <SelectItem value="archived">
                                                Archived
                                            </SelectItem>
                                        )}
                                    </SelectContent>
                                </Select>
                                <InputError message={form.errors.status} />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="prod-category">Category</Label>
                                <Select
                                    value={form.data.category_id}
                                    onValueChange={(value) =>
                                        form.setData('category_id', value)
                                    }
                                >
                                    <SelectTrigger
                                        id="prod-category"
                                        className="w-full"
                                    >
                                        <SelectValue placeholder="Uncategorized" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="none">
                                            Uncategorized
                                        </SelectItem>
                                        {categories.map((category) => (
                                            <SelectItem
                                                key={category.id}
                                                value={String(category.id)}
                                            >
                                                {category.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError message={form.errors.category_id} />
                            </div>
                        </section>

                        <section className="space-y-4 rounded-lg border border-border bg-card p-5">
                            <h2 className="text-sm font-semibold text-foreground">
                                Product image
                            </h2>
                            {previewUrl ? (
                                <div className="relative overflow-hidden rounded-lg border border-border bg-muted/30">
                                    <img
                                        src={previewUrl}
                                        alt="Product preview"
                                        className="aspect-square w-full object-cover"
                                    />
                                    <Button
                                        type="button"
                                        variant="secondary"
                                        size="icon"
                                        className="absolute top-2 right-2 size-7"
                                        onClick={handleRemoveImage}
                                        aria-label="Remove image"
                                    >
                                        <X className="size-3.5" />
                                    </Button>
                                </div>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() =>
                                        fileInputRef.current?.click()
                                    }
                                    className="flex aspect-video w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-muted/20 text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground"
                                >
                                    <ImagePlus className="size-6" />
                                    <span className="text-xs font-medium">
                                        Upload JPG, PNG, or WEBP (max 2 MB)
                                    </span>
                                </button>
                            )}
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                className="hidden"
                                onChange={handleImageChange}
                            />
                            <InputError message={form.errors.image} />
                        </section>

                        <section className="space-y-4 rounded-lg border border-border bg-card p-5">
                            <h2 className="text-sm font-semibold text-foreground">
                                Inventory settings
                            </h2>

                            <div className="flex items-center gap-2.5">
                                <Checkbox
                                    id="prod-track-stock"
                                    checked={form.data.track_stock}
                                    onCheckedChange={(checked) =>
                                        form.setData(
                                            'track_stock',
                                            checked === true,
                                        )
                                    }
                                />
                                <Label
                                    htmlFor="prod-track-stock"
                                    className="cursor-pointer font-normal"
                                >
                                    Track stock per outlet
                                </Label>
                            </div>

                            {form.data.track_stock && (
                                <>
                                    <div className="grid gap-2">
                                        <Label htmlFor="prod-min-stock">
                                            Minimum stock threshold
                                        </Label>
                                        <Input
                                            id="prod-min-stock"
                                            type="number"
                                            min="0"
                                            value={form.data.min_stock}
                                            onChange={(event) =>
                                                form.setData(
                                                    'min_stock',
                                                    Number(event.target.value),
                                                )
                                            }
                                            className="tabular-nums"
                                        />
                                        <InputError
                                            message={form.errors.min_stock}
                                        />
                                    </div>

                                    {!isEdit &&
                                        !form.data.has_variants &&
                                        outlets.length > 0 && (
                                            <div className="space-y-3 border-t border-border pt-3">
                                                <p className="text-xs text-muted-foreground">
                                                    Optional opening stock
                                                    (creates an auditable
                                                    movement record).
                                                </p>
                                                <div className="grid gap-2">
                                                    <Label htmlFor="prod-init-outlet">
                                                        Outlet
                                                    </Label>
                                                    <Select
                                                        value={
                                                            form.data
                                                                .initial_outlet_id
                                                        }
                                                        onValueChange={(
                                                            value,
                                                        ) =>
                                                            form.setData(
                                                                'initial_outlet_id',
                                                                value,
                                                            )
                                                        }
                                                    >
                                                        <SelectTrigger
                                                            id="prod-init-outlet"
                                                            className="w-full"
                                                        >
                                                            <SelectValue />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            {outlets.map(
                                                                (outlet) => (
                                                                    <SelectItem
                                                                        key={
                                                                            outlet.id
                                                                        }
                                                                        value={String(
                                                                            outlet.id,
                                                                        )}
                                                                    >
                                                                        {
                                                                            outlet.name
                                                                        }{' '}
                                                                        (
                                                                        {
                                                                            outlet.code
                                                                        }
                                                                        )
                                                                    </SelectItem>
                                                                ),
                                                            )}
                                                        </SelectContent>
                                                    </Select>
                                                </div>
                                                <div className="grid gap-2">
                                                    <Label htmlFor="prod-init-stock">
                                                        Opening quantity
                                                    </Label>
                                                    <Input
                                                        id="prod-init-stock"
                                                        type="number"
                                                        min="0"
                                                        value={
                                                            form.data
                                                                .initial_stock
                                                        }
                                                        onChange={(event) =>
                                                            form.setData(
                                                                'initial_stock',
                                                                event.target
                                                                    .value,
                                                            )
                                                        }
                                                        className="tabular-nums"
                                                    />
                                                </div>
                                            </div>
                                        )}
                                </>
                            )}
                        </section>

                        <div className="flex items-center justify-end gap-2">
                            <Button variant="outline" asChild>
                                <Link href={productsIndex.url()}>Cancel</Link>
                            </Button>
                            <Button
                                type="submit"
                                disabled={form.processing}
                                data-test="save-product-button"
                            >
                                {form.processing && <Spinner />}
                                {isEdit ? 'Save changes' : 'Create product'}
                            </Button>
                        </div>
                    </div>
                </form>
            </div>
        </>
    );
}

ProductForm.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Products', href: productsIndex.url() },
        { title: 'Details', href: '#' },
    ],
};
