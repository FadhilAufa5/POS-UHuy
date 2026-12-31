import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Printer } from 'lucide-react';
import { show as showSale } from '@/actions/App/Http/Controllers/SaleController';
import { Button } from '@/components/ui/button';
import { formatCurrency } from '@/lib/currency';
import type { SaleDetail } from '@/pages/sales/show';

type Props = {
    sale: SaleDetail;
    business: {
        name: string;
        address: string | null;
        city: string | null;
        phone: string | null;
        email: string | null;
        tax_number: string | null;
        currency: string;
    };
};

export default function SaleReceipt({ sale, business }: Props) {
    return (
        <>
            <Head title={`Struk ${sale.invoice_number}`} />
            <div className="flex min-h-svh flex-col items-center bg-background px-4 py-8 text-foreground print:bg-white print:p-0">
                <div className="mb-6 flex w-full max-w-xs items-center justify-between gap-2 print:hidden">
                    <Button variant="outline" size="sm" asChild>
                        <Link href={showSale.url({ sale: sale.id })}>
                            <ArrowLeft className="size-3.5" />
                            Kembali
                        </Link>
                    </Button>
                    <Button size="sm" onClick={() => window.print()}>
                        <Printer className="size-3.5" />
                        Cetak
                    </Button>
                </div>

                <article className="w-full max-w-xs rounded-lg border border-border bg-white p-5 font-mono text-xs text-neutral-900 shadow-xs print:max-w-none print:rounded-none print:border-0 print:p-2 print:shadow-none">
                    <header className="space-y-1 border-b border-dashed border-neutral-300 pb-3 text-center">
                        <h1 className="text-sm font-bold tracking-tight">
                            {business.name}
                        </h1>
                        <p className="text-[11px] text-neutral-600">
                            {sale.outlet.name} ({sale.outlet.code})
                        </p>
                        {(sale.outlet.address || business.address) && (
                            <p className="text-[11px] text-neutral-600">
                                {sale.outlet.address || business.address}
                            </p>
                        )}
                        {(sale.outlet.phone || business.phone) && (
                            <p className="text-[11px] text-neutral-600">
                                {sale.outlet.phone || business.phone}
                            </p>
                        )}
                        {business.tax_number && (
                            <p className="text-[10px] text-neutral-500">
                                NPWP: {business.tax_number}
                            </p>
                        )}
                    </header>

                    <div className="space-y-0.5 border-b border-dashed border-neutral-300 py-3 text-[11px]">
                        <div className="flex justify-between">
                            <span>No. Struk</span>
                            <span className="font-semibold">
                                {sale.invoice_number}
                            </span>
                        </div>
                        <div className="flex justify-between">
                            <span>Tanggal</span>
                            <span>
                                {sale.sold_at
                                    ? new Date(sale.sold_at).toLocaleString(
                                          'id-ID',
                                      )
                                    : '—'}
                            </span>
                        </div>
                        <div className="flex justify-between">
                            <span>Kasir</span>
                            <span>{sale.cashier_name}</span>
                        </div>
                        <div className="flex justify-between">
                            <span>Pelanggan</span>
                            <span>{sale.customer_name}</span>
                        </div>
                    </div>

                    <ul className="space-y-2 border-b border-dashed border-neutral-300 py-3">
                        {sale.items.map((item) => (
                            <li key={item.id} className="space-y-0.5">
                                <p className="font-medium">
                                    {item.product_name}
                                    {item.variant_name
                                        ? ` (${item.variant_name})`
                                        : ''}
                                </p>
                                <div className="flex justify-between text-[11px] text-neutral-600">
                                    <span>
                                        {item.quantity} x{' '}
                                        {formatCurrency(
                                            item.unit_price,
                                            business.currency,
                                        )}
                                    </span>
                                    <span className="font-medium text-neutral-900">
                                        {formatCurrency(
                                            item.line_total,
                                            business.currency,
                                        )}
                                    </span>
                                </div>
                            </li>
                        ))}
                    </ul>

                    <div className="space-y-1 border-b border-dashed border-neutral-300 py-3 text-[11px]">
                        <div className="flex justify-between">
                            <span>Subtotal</span>
                            <span>
                                {formatCurrency(
                                    sale.subtotal,
                                    business.currency,
                                )}
                            </span>
                        </div>
                        {sale.discount_amount > 0 && (
                            <div className="flex justify-between">
                                <span>
                                    Diskon
                                    {sale.discount_type === 'percent'
                                        ? ` (${sale.discount_value}%)`
                                        : ''}
                                </span>
                                <span>
                                    -
                                    {formatCurrency(
                                        sale.discount_amount,
                                        business.currency,
                                    )}
                                </span>
                            </div>
                        )}
                        {sale.tax_amount > 0 && (
                            <div className="flex justify-between">
                                <span>Pajak ({sale.tax_rate}%)</span>
                                <span>
                                    {formatCurrency(
                                        sale.tax_amount,
                                        business.currency,
                                    )}
                                </span>
                            </div>
                        )}
                        <div className="flex justify-between pt-1 text-xs font-bold">
                            <span>TOTAL</span>
                            <span>
                                {formatCurrency(
                                    sale.grand_total,
                                    business.currency,
                                )}
                            </span>
                        </div>
                    </div>

                    <div className="space-y-1 py-3 text-[11px]">
                        <div className="flex justify-between">
                            <span>Pembayaran</span>
                            <span>{sale.payment_method_label}</span>
                        </div>
                        {sale.payment_reference && (
                            <div className="flex justify-between">
                                <span>Referensi</span>
                                <span>{sale.payment_reference}</span>
                            </div>
                        )}
                        <div className="flex justify-between">
                            <span>Dibayar</span>
                            <span>
                                {formatCurrency(
                                    sale.amount_paid,
                                    business.currency,
                                )}
                            </span>
                        </div>
                        {sale.payment_method === 'cash' && (
                            <div className="flex justify-between font-semibold">
                                <span>Kembalian</span>
                                <span>
                                    {formatCurrency(
                                        sale.change_amount,
                                        business.currency,
                                    )}
                                </span>
                            </div>
                        )}
                    </div>

                    {sale.notes && (
                        <p className="border-t border-dashed border-neutral-300 pt-2 text-center text-[10px] text-neutral-600">
                            {sale.notes}
                        </p>
                    )}

                    <footer className="border-t border-dashed border-neutral-300 pt-3 text-center text-[10px] text-neutral-500">
                        <p>Terima kasih atas kunjungan Anda!</p>
                        <p className="mt-0.5">Didukung oleh UHuy POS</p>
                    </footer>
                </article>
            </div>
        </>
    );
}
