import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Calculator, CheckCircle2, Printer } from 'lucide-react';
import { index as posIndex } from '@/actions/App/Http/Controllers/PosController';
import {
    index as salesIndex,
    receipt as receiptSale,
} from '@/actions/App/Http/Controllers/SaleController';
import { PageHeader } from '@/components/page-header';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { formatCurrency } from '@/lib/currency';
import { dashboard } from '@/routes';

export type SaleDetail = {
    id: number;
    invoice_number: string;
    status: string;
    outlet: {
        name: string;
        code: string;
        address: string | null;
        city: string | null;
        phone: string | null;
    };
    customer_name: string;
    customer_phone: string | null;
    cashier_name: string;
    subtotal: number;
    discount_type: string;
    discount_value: number;
    discount_amount: number;
    tax_rate: number;
    tax_amount: number;
    grand_total: number;
    payment_method: string;
    payment_method_label: string;
    payment_reference: string | null;
    amount_paid: number;
    change_amount: number;
    notes: string | null;
    sold_at: string | null;
    items: {
        id: number;
        product_name: string;
        variant_name: string | null;
        sku: string;
        unit: string;
        unit_price: number;
        quantity: number;
        line_total: number;
    }[];
};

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
    justCompleted: boolean;
    canOperatePos: boolean;
};

export default function SaleShow({
    sale,
    business,
    justCompleted,
    canOperatePos,
}: Props) {
    return (
        <>
            <Head title={`Invoice ${sale.invoice_number}`} />
            <div className="flex flex-1 flex-col gap-6 px-4 py-6 md:px-6">
                <PageHeader
                    title={sale.invoice_number}
                    description={`${sale.outlet.name} · ${sale.customer_name} · Served by ${sale.cashier_name}`}
                    meta={
                        <Badge variant="outline" className="rounded-full">
                            {sale.payment_method_label}
                        </Badge>
                    }
                    actions={
                        <>
                            <Button variant="outline" size="sm" asChild>
                                <Link href={salesIndex.url()}>
                                    <ArrowLeft className="size-3.5" />
                                    Sales
                                </Link>
                            </Button>
                            <Button variant="outline" size="sm" asChild>
                                <a
                                    href={receiptSale.url({ sale: sale.id })}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    <Printer className="size-3.5" />
                                    Print receipt
                                </a>
                            </Button>
                            {canOperatePos && (
                                <Button size="sm" asChild>
                                    <Link href={posIndex.url()}>
                                        <Calculator className="size-3.5" />
                                        New sale
                                    </Link>
                                </Button>
                            )}
                        </>
                    }
                />

                {justCompleted && (
                    <Alert className="border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
                        <CheckCircle2 className="size-4 text-emerald-700 dark:text-emerald-400" />
                        <AlertTitle>Transaction completed</AlertTitle>
                        <AlertDescription className="text-emerald-800 dark:text-emerald-300">
                            {sale.payment_method === 'cash'
                                ? `Paid ${formatCurrency(sale.amount_paid, business.currency)}. Change due: ${formatCurrency(sale.change_amount, business.currency)}. Stock has been deducted automatically.`
                                : `Bank transfer recorded for ${formatCurrency(sale.grand_total, business.currency)}${sale.payment_reference ? ` (${sale.payment_reference})` : ''}. Stock has been deducted automatically.`}
                        </AlertDescription>
                    </Alert>
                )}

                <div className="grid gap-6 lg:grid-cols-12">
                    <div className="overflow-hidden rounded-lg border border-border bg-card lg:col-span-8">
                        <div className="border-b border-border px-5 py-4">
                            <h2 className="text-sm font-semibold">
                                Purchased items
                            </h2>
                        </div>
                        <Table>
                            <TableHeader>
                                <TableRow className="hover:bg-transparent">
                                    <TableHead>Item</TableHead>
                                    <TableHead className="text-right">
                                        Price
                                    </TableHead>
                                    <TableHead className="text-right">
                                        Qty
                                    </TableHead>
                                    <TableHead className="text-right">
                                        Total
                                    </TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {sale.items.map((item) => (
                                    <TableRow key={item.id}>
                                        <TableCell>
                                            <p className="font-medium text-foreground">
                                                {item.product_name}
                                                {item.variant_name && (
                                                    <span className="ml-1 text-xs font-normal text-muted-foreground">
                                                        ({item.variant_name})
                                                    </span>
                                                )}
                                            </p>
                                            <p className="font-mono text-xs text-muted-foreground">
                                                {item.sku}
                                            </p>
                                        </TableCell>
                                        <TableCell className="text-right text-sm text-muted-foreground tabular-nums">
                                            {formatCurrency(
                                                item.unit_price,
                                                business.currency,
                                            )}
                                        </TableCell>
                                        <TableCell className="text-right text-sm tabular-nums">
                                            {item.quantity} {item.unit}
                                        </TableCell>
                                        <TableCell className="text-right text-sm font-semibold tabular-nums">
                                            {formatCurrency(
                                                item.line_total,
                                                business.currency,
                                            )}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>

                    <div className="space-y-4 lg:col-span-4">
                        <section className="space-y-2.5 rounded-lg border border-border bg-card p-5 text-sm">
                            <h2 className="pb-1 text-sm font-semibold">
                                Payment summary
                            </h2>
                            <div className="flex justify-between text-muted-foreground">
                                <span>Subtotal</span>
                                <span className="tabular-nums">
                                    {formatCurrency(
                                        sale.subtotal,
                                        business.currency,
                                    )}
                                </span>
                            </div>
                            {sale.discount_amount > 0 && (
                                <div className="flex justify-between text-muted-foreground">
                                    <span>
                                        Discount
                                        {sale.discount_type === 'percent'
                                            ? ` (${sale.discount_value}%)`
                                            : ''}
                                    </span>
                                    <span className="tabular-nums">
                                        -
                                        {formatCurrency(
                                            sale.discount_amount,
                                            business.currency,
                                        )}
                                    </span>
                                </div>
                            )}
                            {sale.tax_amount > 0 && (
                                <div className="flex justify-between text-muted-foreground">
                                    <span>Tax ({sale.tax_rate}%)</span>
                                    <span className="tabular-nums">
                                        {formatCurrency(
                                            sale.tax_amount,
                                            business.currency,
                                        )}
                                    </span>
                                </div>
                            )}
                            <div className="flex justify-between border-t border-border pt-2.5 text-base font-semibold">
                                <span>Grand total</span>
                                <span className="tabular-nums">
                                    {formatCurrency(
                                        sale.grand_total,
                                        business.currency,
                                    )}
                                </span>
                            </div>
                            <div className="space-y-1.5 border-t border-border pt-2.5 text-xs">
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">
                                        Method
                                    </span>
                                    <span className="font-medium">
                                        {sale.payment_method_label}
                                    </span>
                                </div>
                                {sale.payment_reference && (
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">
                                            Reference
                                        </span>
                                        <span className="font-mono">
                                            {sale.payment_reference}
                                        </span>
                                    </div>
                                )}
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">
                                        Amount paid
                                    </span>
                                    <span className="tabular-nums">
                                        {formatCurrency(
                                            sale.amount_paid,
                                            business.currency,
                                        )}
                                    </span>
                                </div>
                                {sale.payment_method === 'cash' && (
                                    <div className="flex justify-between font-medium">
                                        <span className="text-muted-foreground">
                                            Change
                                        </span>
                                        <span className="tabular-nums">
                                            {formatCurrency(
                                                sale.change_amount,
                                                business.currency,
                                            )}
                                        </span>
                                    </div>
                                )}
                            </div>
                        </section>

                        {sale.notes && (
                            <section className="rounded-lg border border-border bg-card p-5 text-sm">
                                <h2 className="mb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                                    Notes
                                </h2>
                                <p className="text-muted-foreground">
                                    {sale.notes}
                                </p>
                            </section>
                        )}
                    </div>
                </div>
            </div>
        </>
    );
}

SaleShow.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Sales', href: salesIndex.url() },
        { title: 'Invoice', href: '#' },
    ],
};
