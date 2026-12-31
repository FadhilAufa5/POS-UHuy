import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import AppLogoIcon from '@/components/app-logo-icon';
import { Button } from '@/components/ui/button';
import { dashboard, home } from '@/routes';

const errorCopy: Record<number, { title: string; description: string }> = {
    403: {
        title: 'Akses ditolak',
        description:
            'Anda tidak memiliki izin untuk melihat halaman ini pada ruang kerja bisnis aktif.',
    },
    404: {
        title: 'Halaman tidak ditemukan',
        description:
            'Halaman atau data yang Anda cari tidak ditemukan di ruang kerja ini.',
    },
    419: {
        title: 'Sesi berakhir',
        description:
            'Sesi Anda telah kedaluwarsa. Muat ulang halaman lalu coba kembali.',
    },
    500: {
        title: 'Terjadi kesalahan',
        description:
            'Terjadi kesalahan tak terduga pada server. Silakan coba lagi beberapa saat lagi.',
    },
    503: {
        title: 'Layanan tidak tersedia',
        description:
            'UHuy POS sedang menjalani pemeliharaan sementara. Silakan kembali sebentar lagi.',
    },
};

export default function ErrorPage({ status }: { status: number }) {
    const copy = errorCopy[status] ?? {
        title: 'Kesalahan tak terduga',
        description: 'Permintaan Anda belum dapat diproses saat ini.',
    };

    return (
        <>
            <Head title={`${status} — ${copy.title}`} />
            <div className="flex min-h-svh flex-col items-center justify-center bg-background px-4 py-12 text-center">
                <div className="w-full max-w-md space-y-6 rounded-xl border border-border bg-card p-8 shadow-xs">
                    <div className="mx-auto flex size-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                        <AppLogoIcon className="size-5" />
                    </div>
                    <div className="space-y-2">
                        <p className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/60 px-2.5 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">
                            <ShieldAlert className="size-3.5" />
                            Kesalahan {status}
                        </p>
                        <h1 className="text-xl font-semibold tracking-tight text-foreground">
                            {copy.title}
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            {copy.description}
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                        <Button variant="outline" size="sm" asChild>
                            <Link href={home()}>
                                <ArrowLeft className="size-3.5" />
                                Beranda
                            </Link>
                        </Button>
                        <Button size="sm" asChild>
                            <Link href={dashboard()}>Ke dashboard</Link>
                        </Button>
                    </div>
                </div>
            </div>
        </>
    );
}
