export type BusinessRoleValue = 'owner' | 'manager' | 'cashier' | 'staff';

export type BusinessTypeValue = 'general' | 'retail' | 'fnb' | 'service';

export type MembershipStatusValue = 'active' | 'inactive';

export type BusinessSummary = {
    id: number;
    name: string;
    slug: string;
    businessType: BusinessTypeValue;
    businessTypeLabel: string;
    currency: string;
    timezone: string;
    country: string;
    onboardingCompleted: boolean;
};

export type BusinessOption = {
    id: number;
    name: string;
    slug: string;
    businessType: BusinessTypeValue;
    businessTypeLabel: string;
    role: BusinessRoleValue;
    roleLabel: string;
    onboardingCompleted: boolean;
};

export type SubscriptionSummary = {
    planName: string;
    planCode: string;
    status: string;
    statusLabel: string;
    grantsAccess: boolean;
    trialEndsAt: string | null;
};

export type TenantShared = {
    business: BusinessSummary | null;
    role: BusinessRoleValue | null;
    roleLabel: string | null;
    permissions: string[];
    businesses: BusinessOption[];
    subscription: SubscriptionSummary | null;
};

export type BusinessTypeOption = {
    value: BusinessTypeValue;
    label: string;
    description: string;
    available: boolean;
};

export type SelectOption = {
    code?: string;
    value?: string;
    label: string;
};

export type PaginatedResponse<T> = {
    data: T[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number | null;
    to: number | null;
    prev_page_url: string | null;
    next_page_url: string | null;
    links: {
        url: string | null;
        label: string;
        active: boolean;
    }[];
};
