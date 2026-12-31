import { Head, useForm } from '@inertiajs/react';
import { Lock } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
    destroy as destroyBusiness,
    update as updateBusiness,
} from '@/actions/App/Http/Controllers/BusinessController';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { edit as editBusiness } from '@/routes/business';
import type {
    BusinessTypeOption,
    BusinessTypeValue,
    SelectOption,
} from '@/types';

type Props = {
    business: {
        id: number;
        name: string;
        slug: string;
        business_type: BusinessTypeValue;
        business_type_label: string;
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
        tax_rate: string;
    };
    businessTypes: BusinessTypeOption[];
    countries: SelectOption[];
    currencies: SelectOption[];
    timezones: SelectOption[];
    canUpdate: boolean;
    canDelete: boolean;
};

export default function BusinessSettings({
    business,
    businessTypes,
    countries,
    currencies,
    timezones,
    canUpdate,
    canDelete,
}: Props) {
    const [deleteOpen, setDeleteOpen] = useState(false);

    const form = useForm({
        name: business.name,
        business_type: business.business_type,
        legal_name: business.legal_name,
        email: business.email,
        phone: business.phone,
        address: business.address,
        city: business.city,
        state: business.state,
        postal_code: business.postal_code,
        country: business.country,
        currency: business.currency,
        timezone: business.timezone,
        tax_number: business.tax_number,
        tax_rate: business.tax_rate,
    });

    const deleteForm = useForm({
        confirmation_name: '',
        password: '',
    });

    const handleSubmit = (event: FormEvent) => {
        event.preventDefault();
        if (!canUpdate) {
            return;
        }

        form.patch(updateBusiness.url(), {
            preserveScroll: true,
        });
    };

    const handleDelete = (event: FormEvent) => {
        event.preventDefault();
        deleteForm.delete(destroyBusiness.url(), {
            onSuccess: () => setDeleteOpen(false),
        });
    };

    return (
        <>
            <Head title="Pengaturan bisnis" />

            <div className="space-y-6">
                <Heading
                    variant="small"
                    title="Profil bisnis"
                    description="Atur identitas bisnis aktif, preferensi wilayah, dan informasi kontak."
                />

                {!canUpdate && (
                    <Alert>
                        <Lock className="size-4" />
                        <AlertTitle>Akses hanya baca</AlertTitle>
                        <AlertDescription>
                            Peran Anda saat ini dapat melihat pengaturan bisnis,
                            tetapi hanya Pemilik atau Manajer yang dapat
                            mengubahnya.
                        </AlertDescription>
                    </Alert>
                )}

                <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="biz-name">Nama bisnis</Label>
                            <Input
                                id="biz-name"
                                value={form.data.name}
                                onChange={(event) =>
                                    form.setData('name', event.target.value)
                                }
                                disabled={!canUpdate}
                                required
                            />
                            <InputError message={form.errors.name} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="biz-type">Jenis bisnis</Label>
                            <Select
                                value={form.data.business_type}
                                disabled={!canUpdate}
                                onValueChange={(value) =>
                                    form.setData(
                                        'business_type',
                                        value as BusinessTypeValue,
                                    )
                                }
                            >
                                <SelectTrigger id="biz-type" className="w-full">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {businessTypes.map((type) => (
                                        <SelectItem
                                            key={type.value}
                                            value={type.value}
                                            disabled={!type.available}
                                        >
                                            <span className="flex items-center gap-2">
                                                {type.label}
                                                {!type.available && (
                                                    <Badge
                                                        variant="secondary"
                                                        className="px-1.5 py-0 text-[10px]"
                                                    >
                                                        Segera
                                                    </Badge>
                                                )}
                                            </span>
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={form.errors.business_type} />
                        </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="biz-legal">
                                Nama resmi / badan usaha
                            </Label>
                            <Input
                                id="biz-legal"
                                value={form.data.legal_name}
                                onChange={(event) =>
                                    form.setData(
                                        'legal_name',
                                        event.target.value,
                                    )
                                }
                                disabled={!canUpdate}
                            />
                            <InputError message={form.errors.legal_name} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="biz-tax">NPWP / Tax ID</Label>
                            <Input
                                id="biz-tax"
                                value={form.data.tax_number}
                                onChange={(event) =>
                                    form.setData(
                                        'tax_number',
                                        event.target.value,
                                    )
                                }
                                disabled={!canUpdate}
                            />
                            <InputError message={form.errors.tax_number} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="biz-tax-rate">
                                Tarif pajak bawaan (%)
                            </Label>
                            <Input
                                id="biz-tax-rate"
                                type="number"
                                min="0"
                                max="100"
                                step="0.01"
                                value={form.data.tax_rate}
                                onChange={(event) =>
                                    form.setData('tax_rate', event.target.value)
                                }
                                disabled={!canUpdate}
                                className="tabular-nums"
                            />
                            <InputError message={form.errors.tax_rate} />
                        </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="biz-email">Email</Label>
                            <Input
                                id="biz-email"
                                type="email"
                                value={form.data.email}
                                onChange={(event) =>
                                    form.setData('email', event.target.value)
                                }
                                disabled={!canUpdate}
                            />
                            <InputError message={form.errors.email} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="biz-phone">Telepon</Label>
                            <Input
                                id="biz-phone"
                                value={form.data.phone}
                                onChange={(event) =>
                                    form.setData('phone', event.target.value)
                                }
                                disabled={!canUpdate}
                            />
                            <InputError message={form.errors.phone} />
                        </div>
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="biz-address">Alamat</Label>
                        <Textarea
                            id="biz-address"
                            value={form.data.address}
                            onChange={(event) =>
                                form.setData('address', event.target.value)
                            }
                            disabled={!canUpdate}
                            rows={2}
                        />
                        <InputError message={form.errors.address} />
                    </div>

                    <div className="grid gap-4 sm:grid-cols-3">
                        <div className="grid gap-2">
                            <Label htmlFor="biz-city">Kota</Label>
                            <Input
                                id="biz-city"
                                value={form.data.city}
                                onChange={(event) =>
                                    form.setData('city', event.target.value)
                                }
                                disabled={!canUpdate}
                            />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="biz-state">Provinsi</Label>
                            <Input
                                id="biz-state"
                                value={form.data.state}
                                onChange={(event) =>
                                    form.setData('state', event.target.value)
                                }
                                disabled={!canUpdate}
                            />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="biz-postal">Kode pos</Label>
                            <Input
                                id="biz-postal"
                                value={form.data.postal_code}
                                onChange={(event) =>
                                    form.setData(
                                        'postal_code',
                                        event.target.value,
                                    )
                                }
                                disabled={!canUpdate}
                            />
                        </div>
                    </div>

                    <div className="grid gap-4 border-t border-border pt-5 sm:grid-cols-3">
                        <div className="grid gap-2">
                            <Label htmlFor="biz-country">Negara</Label>
                            <Select
                                value={form.data.country}
                                disabled={!canUpdate}
                                onValueChange={(value) =>
                                    form.setData('country', value)
                                }
                            >
                                <SelectTrigger
                                    id="biz-country"
                                    className="w-full"
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {countries.map((item) => (
                                        <SelectItem
                                            key={item.code}
                                            value={item.code ?? ''}
                                        >
                                            {item.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={form.errors.country} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="biz-currency">Mata uang</Label>
                            <Select
                                value={form.data.currency}
                                disabled={!canUpdate}
                                onValueChange={(value) =>
                                    form.setData('currency', value)
                                }
                            >
                                <SelectTrigger
                                    id="biz-currency"
                                    className="w-full"
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {currencies.map((item) => (
                                        <SelectItem
                                            key={item.code}
                                            value={item.code ?? ''}
                                        >
                                            {item.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={form.errors.currency} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="biz-timezone">Zona waktu</Label>
                            <Select
                                value={form.data.timezone}
                                disabled={!canUpdate}
                                onValueChange={(value) =>
                                    form.setData('timezone', value)
                                }
                            >
                                <SelectTrigger
                                    id="biz-timezone"
                                    className="w-full"
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {timezones.map((item) => (
                                        <SelectItem
                                            key={item.value}
                                            value={item.value ?? ''}
                                        >
                                            {item.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={form.errors.timezone} />
                        </div>
                    </div>

                    {canUpdate && (
                        <div className="flex items-center gap-3">
                            <Button
                                type="submit"
                                disabled={form.processing}
                                data-test="save-business-button"
                            >
                                {form.processing && <Spinner />}
                                Simpan perubahan
                            </Button>
                            {form.recentlySuccessful && (
                                <span className="text-xs text-muted-foreground">
                                    Tersimpan
                                </span>
                            )}
                        </div>
                    )}
                </form>
            </div>

            {canDelete && (
                <div className="space-y-4 border-t border-border pt-8">
                    <Heading
                        variant="small"
                        title="Hapus bisnis"
                        description="Arsipkan ruang kerja bisnis ini dan cabut akses seluruh anggota. Anda akan diarahkan ke bisnis lain atau halaman penyiapan."
                    />
                    <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        onClick={() => {
                            deleteForm.clearErrors();
                            deleteForm.reset();
                            setDeleteOpen(true);
                        }}
                        data-test="open-delete-business-button"
                    >
                        Hapus {business.name}
                    </Button>
                </div>
            )}

            <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Hapus {business.name}?</DialogTitle>
                        <DialogDescription>
                            Tindakan ini akan mengarsipkan ruang kerja bisnis
                            dan mencabut akses seluruh anggota tim. Masukkan
                            nama bisnis dan kata sandi Anda untuk konfirmasi.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleDelete} className="space-y-4">
                        <div className="grid gap-2">
                            <Label htmlFor="delete-biz-name">
                                Ketik{' '}
                                <span className="font-semibold text-foreground">
                                    {business.name}
                                </span>{' '}
                                untuk konfirmasi
                            </Label>
                            <Input
                                id="delete-biz-name"
                                value={deleteForm.data.confirmation_name}
                                onChange={(event) =>
                                    deleteForm.setData(
                                        'confirmation_name',
                                        event.target.value,
                                    )
                                }
                                autoComplete="off"
                                required
                            />
                            <InputError
                                message={deleteForm.errors.confirmation_name}
                            />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="delete-biz-password">
                                Kata sandi Anda
                            </Label>
                            <PasswordInput
                                id="delete-biz-password"
                                value={deleteForm.data.password}
                                onChange={(event) =>
                                    deleteForm.setData(
                                        'password',
                                        event.target.value,
                                    )
                                }
                                autoComplete="current-password"
                                required
                            />
                            <InputError message={deleteForm.errors.password} />
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setDeleteOpen(false)}
                                disabled={deleteForm.processing}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                variant="destructive"
                                disabled={
                                    deleteForm.processing ||
                                    deleteForm.data.confirmation_name !==
                                        business.name
                                }
                            >
                                {deleteForm.processing && <Spinner />}
                                Hapus bisnis
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}

BusinessSettings.layout = {
    breadcrumbs: [{ title: 'Pengaturan bisnis', href: editBusiness() }],
};
