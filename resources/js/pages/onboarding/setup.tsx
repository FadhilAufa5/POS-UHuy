import { Head, Link, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    ArrowRight,
    Briefcase,
    Check,
    LogOut,
    ShoppingBag,
    Store,
    Utensils,
    Wrench,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { store as businessStore } from '@/actions/App/Http/Controllers/BusinessController';
import { store as onboardingStore } from '@/actions/App/Http/Controllers/OnboardingController';
import AppLogoIcon from '@/components/app-logo-icon';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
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
import { cn } from '@/lib/utils';
import { dashboard, logout } from '@/routes';
import type {
    BusinessTypeOption,
    BusinessTypeValue,
    SelectOption,
} from '@/types';

type OnboardingDefaults = {
    name: string;
    business_type: BusinessTypeValue;
    legal_name: string;
    email: string;
    phone: string;
    address: string;
    city: string;
    state: string;
    postal_code: string;
    country: string;
    currency: string;
    timezone: string;
    tax_number: string;
    outlet_name: string;
    outlet_code: string;
    outlet_phone: string;
    outlet_same_address: boolean;
    outlet_address: string;
    outlet_city: string;
    outlet_state: string;
    outlet_postal_code: string;
};

type Props = {
    mode: 'onboarding' | 'create';
    businessTypes: BusinessTypeOption[];
    countries: SelectOption[];
    currencies: SelectOption[];
    timezones: SelectOption[];
    defaults: OnboardingDefaults;
};

const stepMeta = [
    {
        number: 1,
        title: 'Dasar bisnis',
        description: 'Nama dan jenis bisnis',
    },
    {
        number: 2,
        title: 'Profil bisnis',
        description: 'Kontak & preferensi wilayah',
    },
    {
        number: 3,
        title: 'Outlet pertama',
        description: 'Lokasi toko utama',
    },
];

const businessTypeIcons: Record<BusinessTypeValue, typeof Store> = {
    general: Briefcase,
    retail: ShoppingBag,
    fnb: Utensils,
    service: Wrench,
};

const stepFields: Record<number, (keyof OnboardingDefaults)[]> = {
    1: ['name', 'business_type'],
    2: [
        'legal_name',
        'email',
        'phone',
        'address',
        'city',
        'state',
        'postal_code',
        'country',
        'currency',
        'timezone',
        'tax_number',
    ],
    3: [
        'outlet_name',
        'outlet_code',
        'outlet_phone',
        'outlet_address',
        'outlet_city',
        'outlet_state',
        'outlet_postal_code',
    ],
};

export default function OnboardingSetup({
    mode,
    businessTypes,
    countries,
    currencies,
    timezones,
    defaults,
}: Props) {
    const [step, setStep] = useState(1);
    const [clientErrors, setClientErrors] = useState<
        Partial<Record<keyof OnboardingDefaults, string>>
    >({});

    const { data, setData, post, processing, errors } =
        useForm<OnboardingDefaults>({
            ...defaults,
        });

    const isOnboarding = mode === 'onboarding';
    const submitUrl = isOnboarding
        ? onboardingStore.url()
        : businessStore.url();

    const getError = (field: keyof OnboardingDefaults): string | undefined =>
        clientErrors[field] ?? errors[field];

    const validateStep = (currentStep: number): boolean => {
        const nextErrors: Partial<Record<keyof OnboardingDefaults, string>> =
            {};

        if (currentStep === 1) {
            if (!data.name.trim()) {
                nextErrors.name = 'Silakan masukkan nama bisnis Anda.';
            }
            const chosenType = businessTypes.find(
                (item) => item.value === data.business_type,
            );
            if (!chosenType || !chosenType.available) {
                nextErrors.business_type =
                    'Silakan pilih jenis bisnis yang tersedia.';
            }
        }

        if (currentStep === 2) {
            if (
                data.email.trim() !== '' &&
                !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())
            ) {
                nextErrors.email = 'Silakan masukkan alamat email yang valid.';
            }
        }

        if (currentStep === 3) {
            if (!data.outlet_name.trim()) {
                nextErrors.outlet_name =
                    'Silakan masukkan nama untuk outlet pertama Anda.';
            }
            const normalizedCode = data.outlet_code.trim().toUpperCase();
            if (!normalizedCode) {
                nextErrors.outlet_code =
                    'Silakan masukkan kode singkat untuk outlet pertama Anda.';
            } else if (!/^[A-Z0-9-]+$/.test(normalizedCode)) {
                nextErrors.outlet_code =
                    'Kode outlet hanya boleh berisi huruf kapital, angka, dan tanda hubung.';
            }
        }

        setClientErrors(nextErrors);

        return Object.keys(nextErrors).length === 0;
    };

    const handleNext = () => {
        if (validateStep(step)) {
            setStep((current) => Math.min(3, current + 1));
        }
    };

    const handleBack = () => {
        setClientErrors({});
        setStep((current) => Math.max(1, current - 1));
    };

    const handleSubmit = (event: FormEvent) => {
        event.preventDefault();

        if (!validateStep(1)) {
            setStep(1);
            return;
        }
        if (!validateStep(2)) {
            setStep(2);
            return;
        }
        if (!validateStep(3)) {
            setStep(3);
            return;
        }

        post(submitUrl, {
            onError: (serverErrors) => {
                const errorKeys = Object.keys(
                    serverErrors,
                ) as (keyof OnboardingDefaults)[];
                for (const candidateStep of [1, 2, 3]) {
                    if (
                        stepFields[candidateStep].some((field) =>
                            errorKeys.includes(field),
                        )
                    ) {
                        setStep(candidateStep);
                        break;
                    }
                }
            },
        });
    };

    return (
        <>
            <Head
                title={
                    isOnboarding ? 'Siapkan bisnis Anda' : 'Tambah bisnis baru'
                }
            />
            <div className="flex min-h-svh flex-col bg-background text-foreground">
                <header className="border-b border-border bg-card">
                    <div className="mx-auto flex h-14 w-full max-w-4xl items-center justify-between px-4 sm:px-6">
                        <div className="flex items-center gap-2.5">
                            <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                                <AppLogoIcon className="size-4.5" />
                            </div>
                            <span className="text-sm font-semibold tracking-tight">
                                UHuy POS
                            </span>
                        </div>

                        {isOnboarding ? (
                            <Button
                                variant="ghost"
                                size="sm"
                                className="text-muted-foreground"
                                asChild
                            >
                                <Link href={logout()} as="button">
                                    <LogOut className="size-3.5" />
                                    Keluar
                                </Link>
                            </Button>
                        ) : (
                            <Button variant="ghost" size="sm" asChild>
                                <Link href={dashboard()}>
                                    <ArrowLeft className="size-3.5" />
                                    Kembali ke dashboard
                                </Link>
                            </Button>
                        )}
                    </div>
                </header>

                <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 py-8 sm:px-6 sm:py-12">
                    <div className="mb-8 space-y-1.5">
                        <h1 className="text-2xl font-semibold tracking-tight">
                            {isOnboarding
                                ? 'Siapkan bisnis Anda'
                                : 'Buat bisnis baru'}
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            {isOnboarding
                                ? 'Selesaikan tiga langkah singkat berikut untuk menyiapkan ruang kerja UHuy POS Anda.'
                                : 'Tambahkan ruang kerja bisnis baru yang terisolasi lengkap dengan outlet dan timnya sendiri.'}
                        </p>
                    </div>

                    <ol
                        className="mb-8 grid grid-cols-3 gap-2 sm:gap-4"
                        aria-label="Langkah penyiapan"
                    >
                        {stepMeta.map((item) => {
                            const isActive = step === item.number;
                            const isDone = step > item.number;

                            return (
                                <li
                                    key={item.number}
                                    className="flex min-w-0 flex-col gap-1.5"
                                >
                                    <div
                                        className={cn(
                                            'h-1 rounded-full transition-colors',
                                            isActive || isDone
                                                ? 'bg-primary'
                                                : 'bg-border',
                                        )}
                                    />
                                    <div className="flex items-center gap-1.5 pt-1">
                                        <span
                                            className={cn(
                                                'flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-medium tabular-nums',
                                                isDone
                                                    ? 'bg-primary text-primary-foreground'
                                                    : isActive
                                                      ? 'border border-primary text-foreground'
                                                      : 'border border-border text-muted-foreground',
                                            )}
                                        >
                                            {isDone ? (
                                                <Check className="size-3" />
                                            ) : (
                                                item.number
                                            )}
                                        </span>
                                        <div className="min-w-0">
                                            <p
                                                className={cn(
                                                    'truncate text-xs font-medium',
                                                    isActive || isDone
                                                        ? 'text-foreground'
                                                        : 'text-muted-foreground',
                                                )}
                                            >
                                                {item.title}
                                            </p>
                                            <p className="hidden truncate text-[11px] text-muted-foreground sm:block">
                                                {item.description}
                                            </p>
                                        </div>
                                    </div>
                                </li>
                            );
                        })}
                    </ol>

                    <form
                        onSubmit={handleSubmit}
                        className="rounded-xl border border-border bg-card shadow-xs"
                    >
                        <div className="space-y-6 p-5 sm:p-8">
                            {step === 1 && (
                                <>
                                    <div className="grid gap-2">
                                        <Label htmlFor="business-name">
                                            Nama bisnis
                                        </Label>
                                        <Input
                                            id="business-name"
                                            value={data.name}
                                            onChange={(event) => {
                                                setData(
                                                    'name',
                                                    event.target.value,
                                                );
                                                setClientErrors((prev) => ({
                                                    ...prev,
                                                    name: undefined,
                                                }));
                                            }}
                                            placeholder="cth. UHuy Mart"
                                            autoFocus
                                        />
                                        <InputError
                                            message={getError('name')}
                                        />
                                    </div>

                                    <div className="grid gap-3">
                                        <div className="space-y-0.5">
                                            <Label>Jenis bisnis</Label>
                                            <p className="text-xs text-muted-foreground">
                                                Pilih model yang paling sesuai
                                                dengan bisnis Anda saat ini.
                                                Jenis bisnis lain segera hadir.
                                            </p>
                                        </div>

                                        <div className="grid gap-3 sm:grid-cols-2">
                                            {businessTypes.map((type) => {
                                                const Icon =
                                                    businessTypeIcons[
                                                        type.value
                                                    ] ?? Store;
                                                const isSelected =
                                                    data.business_type ===
                                                    type.value;

                                                return (
                                                    <button
                                                        key={type.value}
                                                        type="button"
                                                        disabled={
                                                            !type.available
                                                        }
                                                        onClick={() => {
                                                            setData(
                                                                'business_type',
                                                                type.value,
                                                            );
                                                            setClientErrors(
                                                                (prev) => ({
                                                                    ...prev,
                                                                    business_type:
                                                                        undefined,
                                                                }),
                                                            );
                                                        }}
                                                        className={cn(
                                                            'flex flex-col items-start gap-2.5 rounded-lg border p-4 text-left transition-colors',
                                                            isSelected &&
                                                                type.available
                                                                ? 'border-primary bg-muted/40 ring-1 ring-primary'
                                                                : 'border-border bg-card',
                                                            type.available
                                                                ? 'cursor-pointer hover:border-foreground/40'
                                                                : 'cursor-not-allowed opacity-60',
                                                        )}
                                                        data-test={`business-type-${type.value}`}
                                                    >
                                                        <div className="flex w-full items-center justify-between gap-2">
                                                            <div className="flex size-8 items-center justify-center rounded-md border border-border bg-background text-foreground">
                                                                <Icon className="size-4" />
                                                            </div>
                                                            {type.available ? (
                                                                isSelected && (
                                                                    <span className="flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                                                                        <Check className="size-3" />
                                                                    </span>
                                                                )
                                                            ) : (
                                                                <Badge
                                                                    variant="secondary"
                                                                    className="text-[10px]"
                                                                >
                                                                    Segera hadir
                                                                </Badge>
                                                            )}
                                                        </div>
                                                        <div className="space-y-0.5">
                                                            <p className="text-sm font-medium text-foreground">
                                                                {type.label}
                                                            </p>
                                                            <p className="text-xs leading-relaxed text-muted-foreground">
                                                                {
                                                                    type.description
                                                                }
                                                            </p>
                                                        </div>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                        <InputError
                                            message={getError('business_type')}
                                        />
                                    </div>
                                </>
                            )}

                            {step === 2 && (
                                <>
                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <div className="grid gap-2">
                                            <Label htmlFor="legal-name">
                                                Nama resmi{' '}
                                                <span className="text-muted-foreground">
                                                    (opsional)
                                                </span>
                                            </Label>
                                            <Input
                                                id="legal-name"
                                                value={data.legal_name}
                                                onChange={(event) =>
                                                    setData(
                                                        'legal_name',
                                                        event.target.value,
                                                    )
                                                }
                                                placeholder="PT UHuy Nusantara"
                                            />
                                            <InputError
                                                message={getError('legal_name')}
                                            />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="tax-number">
                                                NPWP / Tax ID{' '}
                                                <span className="text-muted-foreground">
                                                    (opsional)
                                                </span>
                                            </Label>
                                            <Input
                                                id="tax-number"
                                                value={data.tax_number}
                                                onChange={(event) =>
                                                    setData(
                                                        'tax_number',
                                                        event.target.value,
                                                    )
                                                }
                                                placeholder="01.234.567.8-901.000"
                                            />
                                            <InputError
                                                message={getError('tax_number')}
                                            />
                                        </div>
                                    </div>

                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <div className="grid gap-2">
                                            <Label htmlFor="business-email">
                                                Email bisnis
                                            </Label>
                                            <Input
                                                id="business-email"
                                                type="email"
                                                value={data.email}
                                                onChange={(event) =>
                                                    setData(
                                                        'email',
                                                        event.target.value,
                                                    )
                                                }
                                                placeholder="halo@bisnis.com"
                                            />
                                            <InputError
                                                message={getError('email')}
                                            />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="business-phone">
                                                Nomor telepon
                                            </Label>
                                            <Input
                                                id="business-phone"
                                                value={data.phone}
                                                onChange={(event) =>
                                                    setData(
                                                        'phone',
                                                        event.target.value,
                                                    )
                                                }
                                                placeholder="+62 812 3456 7890"
                                            />
                                            <InputError
                                                message={getError('phone')}
                                            />
                                        </div>
                                    </div>

                                    <div className="grid gap-2">
                                        <Label htmlFor="business-address">
                                            Alamat lengkap
                                        </Label>
                                        <Textarea
                                            id="business-address"
                                            value={data.address}
                                            onChange={(event) =>
                                                setData(
                                                    'address',
                                                    event.target.value,
                                                )
                                            }
                                            placeholder="Jl. Sudirman No. 10"
                                            rows={2}
                                        />
                                        <InputError
                                            message={getError('address')}
                                        />
                                    </div>

                                    <div className="grid gap-4 sm:grid-cols-3">
                                        <div className="grid gap-2">
                                            <Label htmlFor="business-city">
                                                Kota
                                            </Label>
                                            <Input
                                                id="business-city"
                                                value={data.city}
                                                onChange={(event) =>
                                                    setData(
                                                        'city',
                                                        event.target.value,
                                                    )
                                                }
                                                placeholder="Jakarta"
                                            />
                                            <InputError
                                                message={getError('city')}
                                            />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="business-state">
                                                Provinsi
                                            </Label>
                                            <Input
                                                id="business-state"
                                                value={data.state}
                                                onChange={(event) =>
                                                    setData(
                                                        'state',
                                                        event.target.value,
                                                    )
                                                }
                                                placeholder="DKI Jakarta"
                                            />
                                            <InputError
                                                message={getError('state')}
                                            />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="business-postal">
                                                Kode pos
                                            </Label>
                                            <Input
                                                id="business-postal"
                                                value={data.postal_code}
                                                onChange={(event) =>
                                                    setData(
                                                        'postal_code',
                                                        event.target.value,
                                                    )
                                                }
                                                placeholder="12190"
                                            />
                                            <InputError
                                                message={getError(
                                                    'postal_code',
                                                )}
                                            />
                                        </div>
                                    </div>

                                    <div className="grid gap-4 border-t border-border pt-5 sm:grid-cols-3">
                                        <div className="grid gap-2">
                                            <Label htmlFor="country">
                                                Negara
                                            </Label>
                                            <Select
                                                value={data.country}
                                                onValueChange={(value) =>
                                                    setData('country', value)
                                                }
                                            >
                                                <SelectTrigger
                                                    id="country"
                                                    className="w-full"
                                                >
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {countries.map((item) => (
                                                        <SelectItem
                                                            key={item.code}
                                                            value={
                                                                item.code ?? ''
                                                            }
                                                        >
                                                            {item.label}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            <InputError
                                                message={getError('country')}
                                            />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="currency">
                                                Mata uang
                                            </Label>
                                            <Select
                                                value={data.currency}
                                                onValueChange={(value) =>
                                                    setData('currency', value)
                                                }
                                            >
                                                <SelectTrigger
                                                    id="currency"
                                                    className="w-full"
                                                >
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {currencies.map((item) => (
                                                        <SelectItem
                                                            key={item.code}
                                                            value={
                                                                item.code ?? ''
                                                            }
                                                        >
                                                            {item.label}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            <InputError
                                                message={getError('currency')}
                                            />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="timezone">
                                                Zona waktu
                                            </Label>
                                            <Select
                                                value={data.timezone}
                                                onValueChange={(value) =>
                                                    setData('timezone', value)
                                                }
                                            >
                                                <SelectTrigger
                                                    id="timezone"
                                                    className="w-full"
                                                >
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {timezones.map((item) => (
                                                        <SelectItem
                                                            key={item.value}
                                                            value={
                                                                item.value ?? ''
                                                            }
                                                        >
                                                            {item.label}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            <InputError
                                                message={getError('timezone')}
                                            />
                                        </div>
                                    </div>
                                </>
                            )}

                            {step === 3 && (
                                <>
                                    <div className="grid gap-4 sm:grid-cols-3">
                                        <div className="grid gap-2 sm:col-span-2">
                                            <Label htmlFor="outlet-name">
                                                Nama outlet
                                            </Label>
                                            <Input
                                                id="outlet-name"
                                                value={data.outlet_name}
                                                onChange={(event) => {
                                                    setData(
                                                        'outlet_name',
                                                        event.target.value,
                                                    );
                                                    setClientErrors((prev) => ({
                                                        ...prev,
                                                        outlet_name: undefined,
                                                    }));
                                                }}
                                                placeholder="Toko Utama"
                                            />
                                            <InputError
                                                message={getError(
                                                    'outlet_name',
                                                )}
                                            />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="outlet-code">
                                                Kode outlet
                                            </Label>
                                            <Input
                                                id="outlet-code"
                                                value={data.outlet_code}
                                                onChange={(event) => {
                                                    setData(
                                                        'outlet_code',
                                                        event.target.value.toUpperCase(),
                                                    );
                                                    setClientErrors((prev) => ({
                                                        ...prev,
                                                        outlet_code: undefined,
                                                    }));
                                                }}
                                                placeholder="MAIN"
                                                maxLength={32}
                                                className="font-mono uppercase"
                                            />
                                            <InputError
                                                message={getError(
                                                    'outlet_code',
                                                )}
                                            />
                                        </div>
                                    </div>

                                    <div className="flex items-start gap-3 rounded-lg border border-border bg-muted/30 p-3.5">
                                        <Checkbox
                                            id="outlet-same-address"
                                            checked={data.outlet_same_address}
                                            onCheckedChange={(checked) =>
                                                setData(
                                                    'outlet_same_address',
                                                    checked === true,
                                                )
                                            }
                                            className="mt-0.5"
                                        />
                                        <div className="space-y-0.5">
                                            <Label
                                                htmlFor="outlet-same-address"
                                                className="cursor-pointer font-medium"
                                            >
                                                Alamat &amp; telepon sama dengan
                                                profil bisnis
                                            </Label>
                                            <p className="text-xs text-muted-foreground">
                                                Anda dapat mengubah outlet ini
                                                atau menambah cabang lain kapan
                                                saja.
                                            </p>
                                        </div>
                                    </div>

                                    {!data.outlet_same_address && (
                                        <div className="space-y-4">
                                            <div className="grid gap-2">
                                                <Label htmlFor="outlet-phone">
                                                    Telepon outlet
                                                </Label>
                                                <Input
                                                    id="outlet-phone"
                                                    value={data.outlet_phone}
                                                    onChange={(event) =>
                                                        setData(
                                                            'outlet_phone',
                                                            event.target.value,
                                                        )
                                                    }
                                                    placeholder="+62 21 5550 1001"
                                                />
                                                <InputError
                                                    message={getError(
                                                        'outlet_phone',
                                                    )}
                                                />
                                            </div>

                                            <div className="grid gap-2">
                                                <Label htmlFor="outlet-address">
                                                    Alamat outlet
                                                </Label>
                                                <Textarea
                                                    id="outlet-address"
                                                    value={data.outlet_address}
                                                    onChange={(event) =>
                                                        setData(
                                                            'outlet_address',
                                                            event.target.value,
                                                        )
                                                    }
                                                    rows={2}
                                                />
                                                <InputError
                                                    message={getError(
                                                        'outlet_address',
                                                    )}
                                                />
                                            </div>

                                            <div className="grid gap-4 sm:grid-cols-3">
                                                <div className="grid gap-2">
                                                    <Label htmlFor="outlet-city">
                                                        Kota
                                                    </Label>
                                                    <Input
                                                        id="outlet-city"
                                                        value={data.outlet_city}
                                                        onChange={(event) =>
                                                            setData(
                                                                'outlet_city',
                                                                event.target
                                                                    .value,
                                                            )
                                                        }
                                                    />
                                                </div>
                                                <div className="grid gap-2">
                                                    <Label htmlFor="outlet-state">
                                                        Provinsi
                                                    </Label>
                                                    <Input
                                                        id="outlet-state"
                                                        value={
                                                            data.outlet_state
                                                        }
                                                        onChange={(event) =>
                                                            setData(
                                                                'outlet_state',
                                                                event.target
                                                                    .value,
                                                            )
                                                        }
                                                    />
                                                </div>
                                                <div className="grid gap-2">
                                                    <Label htmlFor="outlet-postal">
                                                        Kode pos
                                                    </Label>
                                                    <Input
                                                        id="outlet-postal"
                                                        value={
                                                            data.outlet_postal_code
                                                        }
                                                        onChange={(event) =>
                                                            setData(
                                                                'outlet_postal_code',
                                                                event.target
                                                                    .value,
                                                            )
                                                        }
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </>
                            )}
                        </div>

                        <div className="flex items-center justify-between gap-3 border-t border-border bg-muted/20 px-5 py-4 sm:px-8">
                            <div>
                                {step > 1 ? (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        onClick={handleBack}
                                        disabled={processing}
                                    >
                                        <ArrowLeft className="size-4" />
                                        Kembali
                                    </Button>
                                ) : (
                                    <span className="text-xs text-muted-foreground tabular-nums">
                                        Langkah {step} dari 3
                                    </span>
                                )}
                            </div>

                            {step < 3 ? (
                                <Button
                                    type="button"
                                    onClick={handleNext}
                                    data-test="onboarding-next-button"
                                >
                                    Lanjutkan
                                    <ArrowRight className="size-4" />
                                </Button>
                            ) : (
                                <Button
                                    type="submit"
                                    disabled={processing}
                                    data-test="onboarding-submit-button"
                                >
                                    {processing && <Spinner />}
                                    {isOnboarding
                                        ? 'Mulai ruang kerja'
                                        : 'Buat bisnis'}
                                </Button>
                            )}
                        </div>
                    </form>
                </main>
            </div>
        </>
    );
}
