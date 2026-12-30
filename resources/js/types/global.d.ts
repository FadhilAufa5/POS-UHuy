import type { Auth } from '@/types/auth';
import type { NotificationsShared } from '@/types/notification';
import type { TenantShared } from '@/types/tenant';

declare module 'react' {
    interface InputHTMLAttributes<T> {
        passwordrules?: string;
    }
}

declare module '@inertiajs/core' {
    export interface InertiaConfig {
        sharedPageProps: {
            name: string;
            auth: Auth;
            tenant: TenantShared;
            notifications: NotificationsShared;
            sidebarOpen: boolean;
            [key: string]: unknown;
        };
    }
}
