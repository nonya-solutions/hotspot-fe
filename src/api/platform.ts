import { useQuery } from "@tanstack/react-query"
import { Get, Patch, Post, Put } from "."
import { unwrap } from "./routers"
import { getCurrency } from "../utils/currency"

/* Types mirror api/modules/platform and api/modules/policy. */

export interface PolicyDefinition {
    key: string
    label: string
    group: "revenue" | "payouts" | "tenants" | string
    type: "percent" | "money" | "boolean" | "text" | "email" | "phone" | "date" | "bands" | "number"
    default: string
    min: number
    max: number
    description: string
    overridable: boolean
    /** Set for one tenant at a time; there is no platform-wide value. */
    tenantOnly?: boolean
    optional: boolean
    /** Readable without signing in (contact and legal details). */
    public: boolean
}

export interface PolicyResponse {
    catalogue: PolicyDefinition[]
    values: Record<string, string>
}

export interface SeriesPoint {
    date: string
    gross: number
    commission: number
}

export interface Overview {
    tenants: number
    activeTenants: number
    routers: number
    onlineRouters: number
    grossSales: number
    commission: number
    payoutVolume: number
    payoutFees: number
    pendingPayouts: number
    openSupport: number
    walletBalances: number
    series: SeriesPoint[]
}

export interface Tenant {
    id: number
    name: string
    email: string
    phone: string
    /** Photo keys: see utils/photo.ts. */
    photo?: string
    suspended: boolean
    createdAt: string
    routers: number
    onlineRouters: number
    grossSales: number
    commission: number
    balance: number
    commissionPercent: number
    /** Fee on vouchers not paid with Mobile Money. */
    voucherFeePercent?: number
    overrides: Record<string, string>
}

export interface TenantDetail extends Tenant {
    effective: Record<string, string>
    /** The tenant has hidden free access on their own login page. */
    freeAccessOff?: boolean
}

export interface PlatformRouter {
    id: number
    name: string
    location: string
    model: string
    isActive: boolean
    tenantId: number
    tenantName: string
    tenantPhoto?: string
    connected: boolean
    online: boolean
    lastSeen: string
    createdAt: string
}

export interface Payout {
    id: number
    createdAt: string
    tenantId: number
    tenantName: string
    tenantPhoto?: string
    destinationType: string
    bankName: string
    phoneAccount: string
    amount: number
    charges: number
    reason: string
    status: "pending" | "processing" | "success" | "failed"
    transactionId: string
    /** A super admin's withdrawal of the platform's own earnings. */
    platform: boolean
    failureReason: string
}

/** The platform's own earnings (GET /platform/wallet). */
export interface PlatformWallet {
    commission: number
    topupFees: number
    voucherFees: number
    pppoeFees: number
    payoutFees: number
    smsCharges: number
    providerFees: number
    uncollected: number
    withdrawn: number
    /** Money at the provider that no record explains, counted in balance. */
    unrecorded: number
    balance: number
    owedToTenants: number
    /** null when the payment provider doesn't report it. */
    providerBalance: number | null
    available: number
    note: string
    currency: string
}

/** What a test-data wipe would clear (POST /platform/development). */
export interface DevStatus {
    allowed: boolean
    /** Why a wipe can't run now. */
    reason: string
    provider: string
    environment: string
    payments: number
    transactions: number
    payouts: number
    balances: number
    vouchers: number
    /** What resetting the whole app would remove. */
    reset: {
        accounts: number
        routers: number
        vouchers: number
        livePayments: number
        /** Payments and payouts with no result yet; a reset ignores them. */
        unfinished: number
        superAdmins: number
        /** A backup was emailed in the last hour. */
        backedUp: boolean
    }
}

/** An SMS provider's price (0 when it doesn't say) and remaining credit. */
export interface SmsAccount {
    provider: string
    costPerSms: number
    balance: number
    /** "UGX", or "credits" (one per SMS). */
    currency: string
    networks: Record<string, string> | null
    notice: string
}

export interface SmsProvider {
    name: string
    label: string
    site: string
    role: "main" | "backup" | ""
    /** All required keys are saved. */
    ready: boolean
    /** A secret's value is only a hint, such as "••••4f2a". */
    fields: { key: string; label: string; secret: boolean; optional: boolean; set: boolean; value: string }[]
    account: SmsAccount | null
    problem: string
}

/** GET /platform/sms */
export interface SmsSettings {
    providers: SmsProvider[]
    /** Who decides the provider: saved here, the server's env, or nobody. */
    source: "console" | "server" | "off"
    sending: string
}

/** GET /platform/backup: the latest database backup and when the next is due. */
export interface BackupStatus {
    last: { id: number; status: "running" | "sent" | "failed"; manual: boolean; sentTo: string; size: number; error: string; startedAt: string } | null
    next: string | null
    to: string[]
}

/** The key that locks saved keys and router passwords (GET /platform/secret-key). */
export interface SecretKeyStatus {
    ready: boolean
    /** Saved values the current key can't open. */
    locked: { settings: number; smsProviders: number; routers: number; pppoe: number }
}

/** One server setting (GET /platform/server-settings). */
export interface ServerSetting {
    key: string
    label: string
    group: string
    type: "select" | "secret" | "text" | "email" | "emails" | "url" | "number" | "hosts" | "ips"
    options?: { value: string; label: string }[]
    default: string
    description: string
    value: string
    set: boolean
    source: "console" | "server" | "default"
    /** Payment settings: the gateway, and sandbox/live keys, they belong to. */
    gateway?: string
    mode?: "sandbox" | "live"
}

export interface SupportRequest {
    id: number
    createdAt: string
    name: string
    email: string
    phone: string
    topic: "password_reset" | "other"
    message: string
    status: "open" | "resolved"
    note: string
    resolvedAt: string | null
    /** Set when the email belongs to an account. */
    accountId: number | null
    accountName: string
    accountPhoto?: string
    accountRole: string
}

export interface SupportRequestCreate {
    name?: string
    email: string
    phone?: string
    topic: "password_reset" | "other"
    message?: string
}

/** Contact and legal details the super admin configures (public). */
export interface PublicContact {
    "contact.supportEmail": string
    "contact.supportPhone": string
    "legal.companyName": string
    "legal.address": string
    "legal.country": string
    "legal.email": string
    "legal.updated": string
    "payments.commissionPercent": string
    "disbursements.mobileMoneyFeePercent": string
    "disbursements.bankTransferFee": string
    "disbursements.minimumAmount": string
    "disbursements.maximumAmount": string
    "disbursements.mobileMoneyFeeBands": string
}

export const publicApi = {
    contact: () => unwrap(Get<PublicContact>("public/contact", { silent: true })),
    createSupportRequest: (body: SupportRequestCreate) =>
        unwrap(Post<{ id: number }, SupportRequestCreate>("public/support-requests", body)),
}

export interface MapRouter {
    id: number
    name: string
    location: string
    model: string
    latitude: number | null
    longitude: number | null
    /** False for a pin guessed from a place name, or none. */
    locationExact?: boolean
    locationSource?: string
    locationAccuracy?: number | null
    isActive: boolean
    tenantId: number
    tenantName: string
    online: boolean
    lastSeen: string
    activeUsers: number
    sales30d: number
    /** currency -> total, e.g. { UGX: 150000 } */
    revenue30d: Record<string, number> | null
}

export const platformKeys = {
    overview: ["platform", "overview"] as const,
    policy: ["platform", "policy"] as const,
    tenants: (search = "") => ["platform", "tenants", search] as const,
    tenant: (id: number) => ["platform", "tenant", id] as const,
    routers: ["platform", "routers"] as const,
    routerMap: ["platform", "routers", "map"] as const,
    payouts: (status: string) => ["platform", "payouts", status] as const,
    support: (status: string) => ["platform", "support", status] as const,
    wallet: ["platform", "wallet"] as const,
    withdrawals: ["platform", "wallet", "withdrawals"] as const,
    sms: ["platform", "sms"] as const,
    serverSettings: ["platform", "server-settings"] as const,
    backup: ["platform", "backup"] as const,
    secretKey: ["platform", "secret-key"] as const,
    contact: ["public", "contact"] as const,
}

export const platformApi = {
    overview: () => unwrap(Get<Overview>("platform/overview")),
    policy: () => unwrap(Get<PolicyResponse>("platform/policy")),
    savePolicy: (values: Record<string, string>) =>
        unwrap(Put<Record<string, string>, { values: Record<string, string> }>("platform/policy", { values })),
    tenants: (search = "") =>
        unwrap(Get<Tenant[]>(`platform/tenants${search ? `?search=${encodeURIComponent(search)}` : ""}`)),
    tenant: (id: number) => unwrap(Get<TenantDetail>(`platform/tenants/${id}`)),
    setSuspended: (id: number, suspended: boolean) =>
        unwrap(Patch<{ suspended: boolean }, { suspended: boolean }>(`platform/tenants/${id}`, { suspended })),
    saveTenantPolicy: (id: number, values: Record<string, string | null>) =>
        unwrap(Put<unknown, { values: Record<string, string | null> }>(`platform/tenants/${id}/policy`, { values })),
    routers: () => unwrap(Get<PlatformRouter[]>("platform/routers")),
    routerMap: () => unwrap(Get<MapRouter[]>("platform/routers/map")),
    payouts: (status: string) =>
        unwrap(Get<Payout[]>(`platform/disbursements${status ? `?status=${status}` : ""}`)),
    supportRequests: (status: string) =>
        unwrap(Get<SupportRequest[]>(`platform/support-requests${status ? `?status=${status}` : ""}`)),
    updateSupportRequest: (id: number, body: { status?: "open" | "resolved"; note?: string }) =>
        unwrap(Patch<unknown, { status?: string; note?: string }>(`platform/support-requests/${id}`, body)),
    wallet: () => unwrap(Get<PlatformWallet>("platform/wallet")),
    withdrawals: () => unwrap(Get<Payout[]>("platform/disbursements?platform=true")),
    withdraw: (body: { phoneAccount: string; amount: number }) =>
        unwrap(Post<{ status: string }, { phoneAccount: string; amount: number }>("platform/wallet/withdraw", body, { timeoutMs: 60000, silent: true })),
    openDevelopment: () => unwrap(Post<DevStatus, object>("platform/development", {}, { silent: true })),
    wipeTestData: (body: { phrase: string; vouchers: boolean }) =>
        unwrap(Post<DevStatus, typeof body>("platform/development/wipe", body, { timeoutMs: 60000, silent: true })),
    resetApp: (body: { phrase: string; withoutBackup: boolean }) =>
        unwrap(Post<{ accounts: number }, typeof body>("platform/development/reset", body, { timeoutMs: 60000, silent: true })),
    sms: () => unwrap(Get<SmsSettings>("platform/sms", { timeoutMs: 30000 })),
    saveSms: (body: { main: string; backup: string; keys: Record<string, Record<string, string>> }) =>
        unwrap(Put<unknown, typeof body>("platform/sms", body, { silent: true })),
    /** provider "" sends it the way customers' texts go (main, then backup). */
    testSms: (body: { provider: string; phone: string }) =>
        unwrap(Post<{ message: string }, typeof body>("platform/sms/test", body, { timeoutMs: 45000, silent: true })),
    testEmail: (body: { email: string }) =>
        unwrap(Post<{ message: string }, typeof body>("platform/email/test", body, { timeoutMs: 45000, silent: true })),
    testPush: () =>
        unwrap(Post<{ message: string }, object>("platform/push/test", {}, { timeoutMs: 60000, silent: true })),
    testStorage: () =>
        unwrap(Post<{ message: string }, object>("platform/storage/test", {}, { timeoutMs: 45000, silent: true })),
    secretKey: () => unwrap(Get<SecretKeyStatus>("platform/secret-key")),
    showSecretKey: () => unwrap(Post<{ key: string }, object>("platform/secret-key/show", {}, { silent: true })),
    unlockSecrets: (key: string) => unwrap(Post<{ message: string }, { key: string }>("platform/secret-key/unlock", { key }, { silent: true })),
    backup: () => unwrap(Get<BackupStatus>("platform/backup")),
    sendBackup: () => unwrap(Post<{ message: string }, object>("platform/backup", {}, { silent: true })),
    serverSettings: () =>
        unwrap(Get<{ settings: ServerSetting[]; payments: { ok: boolean; message: string }; sending: { sms: boolean; email: boolean } }>("platform/server-settings", { timeoutMs: 30000 })),
    saveServerSettings: (values: Record<string, string | null>) =>
        unwrap(Put<unknown, { values: Record<string, string | null> }>("platform/server-settings", { values }, { silent: true })),
    decidePayout: (id: number, status: "success" | "failed") =>
        unwrap(Patch<unknown, { status: string }>(`platform/disbursements/${id}`, { status })),
}

export const formatPolicyValue = (def: PolicyDefinition | undefined, value: string | undefined) => {
    if (!def) return value ?? ""
    if (value === undefined || value === "") {
        if (def.key === "pppoe.commissionPercent") return "Normal commission"
        if (def.type === "number") return "No limit"
        return def.type === "percent" && def.optional ? "Tiered default" : "Not set"
    }
    if (def.type === "percent") return `${value}%`
    if (def.type === "money") return `${getCurrency()} ${Number(value).toLocaleString()}`
    if (def.type === "boolean") return value === "true" ? "On" : "Off"
    if (def.type === "bands") {
        try {
            const b = JSON.parse(value) as { fee: number }[]
            const fees = b.map(x => x.fee)
            return `${b.length} bands · ${getCurrency()} ${Math.min(...fees).toLocaleString()} – ${Math.max(...fees).toLocaleString()}`
        } catch {
            return "Invalid table"
        }
    }
    if (def.type === "date") return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })
    return value
}

/** Contact + legal details for public pages; cached for the session. */
export const useContact = () =>
    useQuery({ queryKey: platformKeys.contact, queryFn: publicApi.contact, staleTime: 10 * 60_000, retry: 1 })
