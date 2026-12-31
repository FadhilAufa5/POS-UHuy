import { Head, Link, usePage } from '@inertiajs/react';
import {
    ArrowRight,
    Building2,
    Check,
    ShieldCheck,
    Store,
    Users,
} from 'lucide-react';
import AppLogoIcon from '@/components/app-logo-icon';
import { Button } from '@/components/ui/button';
import { dashboard, login, register } from '@/routes';

const pillars = [
    {
        icon: Building2,
        title: 'Multi-bisnis sejak awal',
        description:
            'Kelola berbagai merek atau toko dalam satu akun dengan isolasi data tenant yang ketat di setiap catatan.',
    },
    {
        icon: Store,
        title: 'Siap multi-outlet',
        description:
            'Atur lokasi, kode cabang, dan toko utama Anda sejak hari pertama.',
    },
    {
        icon: Users,
        title: 'Akses tim berbasis peran',
        description:
            'Berikan hak akses yang tepat bagi Pemilik, Manajer, Kasir, dan Staf sesuai tugasnya.',
    },
];

const roadmap = [
    'Ruang kerja & tampilan responsif',
    'Autentikasi, verifikasi & penyiapan bisnis',
    'Multi-tenancy basis data bersama & RBAC',
    'Manajemen produk & katalog',
    'Inventori, pergerakan stok & opname',
    'Kasir (POS), pelanggan & struk',
];

export default function Welcome() {
    const { auth, name } = usePage().props;

    return (
        <>
            <Head title="UHuy POS — Satu platform. Setiap bisnis." />
            <div className="flex min-h-svh flex-col bg-background text-foreground">
                <header className="sticky top-0 z-20 border-b border-border/80 bg-background/90 backdrop-blur-sm">
                    <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
                        <Link
                            href="/"
                            className="inline-flex items-center gap-2.5"
                        >
                            <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                                <AppLogoIcon className="size-4.5" />
                            </div>
                            <span className="text-sm font-semibold tracking-tight">
                                {name || 'UHuy POS'}
                            </span>
                        </Link>

                        <nav className="flex items-center gap-2 sm:gap-3">
                            {auth.user ? (
                                <Button size="sm" asChild>
                                    <Link href={dashboard()}>
                                        Buka dashboard
                                        <ArrowRight className="size-3.5" />
                                    </Link>
                                </Button>
                            ) : (
                                <>
                                    <Button variant="ghost" size="sm" asChild>
                                        <Link href={login()}>Masuk</Link>
                                    </Button>
                                    <Button size="sm" asChild>
                                        <Link href={register()}>
                                            Mulai sekarang
                                            <ArrowRight className="size-3.5" />
                                        </Link>
                                    </Button>
                                </>
                            )}
                        </nav>
                    </div>
                </header>

                <main className="flex-1">
                    <section className="mx-auto w-full max-w-6xl px-4 pt-16 pb-14 sm:px-6 sm:pt-24 sm:pb-20">
                        <div className="max-w-2xl space-y-6">
                            <p className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
                                <ShieldCheck className="size-3.5 text-foreground" />
                                Satu platform. Setiap bisnis.
                            </p>
                            <h1 className="text-3xl font-semibold tracking-tight text-balance text-foreground sm:text-5xl sm:leading-[1.1]">
                                Operasional sederhana dan andal untuk bisnis
                                yang bertumbuh.
                            </h1>
                            <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                                UHuy POS membantu toko ritel dan usaha umum
                                mengelola outlet, tim, hak akses, stok, dan
                                transaksi kasir harian dari satu ruang kerja
                                yang tenang dan aman.
                            </p>
                            <div className="flex flex-wrap items-center gap-3 pt-1">
                                {auth.user ? (
                                    <Button size="lg" asChild>
                                        <Link href={dashboard()}>
                                            Buka ruang kerja
                                            <ArrowRight className="size-4" />
                                        </Link>
                                    </Button>
                                ) : (
                                    <>
                                        <Button size="lg" asChild>
                                            <Link href={register()}>
                                                Buat ruang kerja gratis
                                                <ArrowRight className="size-4" />
                                            </Link>
                                        </Button>
                                        <Button
                                            size="lg"
                                            variant="outline"
                                            asChild
                                        >
                                            <Link href={login()}>
                                                Masuk ke akun
                                            </Link>
                                        </Button>
                                    </>
                                )}
                            </div>
                        </div>

                        <div className="mt-16 grid gap-8 border-t border-border pt-10 md:grid-cols-3">
                            {pillars.map((pillar) => (
                                <div key={pillar.title} className="space-y-2.5">
                                    <div className="flex size-9 items-center justify-center rounded-lg border border-border bg-card text-foreground">
                                        <pillar.icon className="size-4" />
                                    </div>
                                    <h2 className="text-sm font-semibold text-foreground">
                                        {pillar.title}
                                    </h2>
                                    <p className="text-sm leading-relaxed text-muted-foreground">
                                        {pillar.description}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </section>

                    <section className="border-t border-border bg-card">
                        <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-14 sm:px-6 md:grid-cols-12 md:items-start">
                            <div className="space-y-2 md:col-span-5">
                                <h2 className="text-lg font-semibold tracking-tight text-foreground">
                                    Dibangun di atas fondasi multi-tenant yang
                                    kokoh
                                </h2>
                                <p className="text-sm leading-relaxed text-muted-foreground">
                                    Setiap data bisnis terisolasi di backend,
                                    siap berkembang mulus dari usaha ritel dan
                                    umum ke F&amp;B maupun bisnis jasa.
                                </p>
                            </div>
                            <ul className="grid gap-3 sm:grid-cols-2 md:col-span-7">
                                {roadmap.map((item) => {
                                    const isNext = item.endsWith('(next)');

                                    return (
                                        <li
                                            key={item}
                                            className="flex items-center gap-2.5 border-b border-border/70 pb-3 text-sm"
                                        >
                                            <span
                                                className={
                                                    isNext
                                                        ? 'flex size-5 shrink-0 items-center justify-center rounded-full border border-border text-[10px] text-muted-foreground'
                                                        : 'flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground'
                                                }
                                            >
                                                {!isNext ? (
                                                    <Check className="size-3" />
                                                ) : (
                                                    '·'
                                                )}
                                            </span>
                                            <span
                                                className={
                                                    isNext
                                                        ? 'text-muted-foreground'
                                                        : 'text-foreground'
                                                }
                                            >
                                                {item}
                                            </span>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    </section>
                </main>

                <footer className="border-t border-border bg-background">
                    <div className="mx-auto flex w-full max-w-6xl flex-col items-start justify-between gap-2 px-4 py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:px-6">
                        <span>
                            &copy; {new Date().getFullYear()}{' '}
                            {name || 'UHuy POS'}. Hak cipta dilindungi.
                        </span>
                        <span>Satu platform. Setiap bisnis.</span>
                    </div>
                </footer>
            </div>
        </>
    );
}
