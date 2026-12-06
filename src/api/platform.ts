import { useQuery } from "@tanstack/react-query"
import { Get, Patch, Post, Put } from "."
import { unwrap } from "./routers"
import { getCurrency } from "../utils/currency"

/* Types mirror api/modules/platform and api/modules/policy. */

export interface PolicyDefinition {
    key: string
    label: string
    group: "revenue" | "payouts" | "tenants" | string
    type: "percent" | "money" | "boolean" | "text" | "email" | "phone" | "date" | "bands"
    default: string
    min: number
    max: number
    description: string
    overridable: boolean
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
    suspended: boolean
    createdAt: string
    routers: number
    onlineRouters: number
    grossSales: number
    commission: number
    balance: number
    commissionPercent: number
    overrides: Record<string, string>
}

export interface TenantDetail extends Tenant {
    effective: Record<string, string>
}

export interface PlatformRouter {
    id: number
    name: string
    location: string
    model: string
    isActive: boolean
    tenantId: number
    tenantName: string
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
    destinationType: string
    bankName: string
    phoneAccount: string
    amount: number
    charges: number
    reason: string
    status: "pending" | "success" | "failed"
    transactionId: string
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
    decidePayout: (id: number, status: "success" | "failed") =>
        unwrap(Patch<unknown, { status: string }>(`platform/disbursements/${id}`, { status })),
}

export const formatPolicyValue = (def: PolicyDefinition | undefined, value: string | undefined) => {
    if (!def) return value ?? ""
    if (value === undefined || value === "") return def.type === "percent" && def.optional ? "Tiered default" : "Not set"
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
