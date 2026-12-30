import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import AppLogoIcon from '@/components/app-logo-icon';
import { Button } from '@/components/ui/button';
import { dashboard, home } from '@/routes';

const errorCopy: Record<number, { title: string; description: string }> = {
    403: {
        title: 'Access denied',
        description:
            'You do not have permission to view this resource in the active business workspace.',
    },
    404: {
        title: 'Page not found',
        description:
            'The page or record you requested could not be found in this workspace.',
    },
    419: {
        title: 'Session expired',
        description:
            'Your session has timed out. Refresh the page and try again.',
    },
    500: {
        title: 'Something went wrong',
        description:
            'An unexpected server error occurred. Please try again in a moment.',
    },
    503: {
        title: 'Service unavailable',
        description:
            'UHuy POS is temporarily undergoing maintenance. Please check back shortly.',
    },
};

export default function ErrorPage({ status }: { status: number }) {
    const copy = errorCopy[status] ?? {
        title: 'Unexpected error',
        description: 'We could not complete your request right now.',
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
                            Error {status}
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
                                Home
                            </Link>
                        </Button>
                        <Button size="sm" asChild>
                            <Link href={dashboard()}>Go to dashboard</Link>
                        </Button>
                    </div>
                </div>
            </div>
        </>
    );
}
