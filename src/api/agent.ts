import { Get, Post } from "./index"
import { getCurrency } from "../utils/currency"

/** Role of team members who use the agent portal (/agent). */
export const AGENT_ROLE = "Agent"

/** Team member who collects cash from agents in the field and records it. */
export const MANAGER_ROLE = "Hotspot Manager"

export interface AgentMe {
    id: number
    name: string
    email: string
    phone: string
    role: string
    mustChangePassword: boolean
    business: string
    supportPhone: string
}

export interface SoldVoucher {
    id: number
    code: string
    package: string
    price: number
    currency: string
    duration: string
    expiresOn: string
    phone: string
    payerName: string
    soldAt: string
}

export type VoucherState = "unused" | "used" | "expired" | "deactivated"

/** A voucher the owner attached to this agent. */
export interface AgentVoucher extends SoldVoucher {
    data: string
    state: VoucherState
    firstLogin: string
    note: string
}

export interface AgentVoucherPage {
    items: AgentVoucher[]
    /** Matching the search and state; the counts below cover all of them. */
    total: number
    page: number
    limit: number
    all: number
    unused: number
    used: number
    expired: number
    deactivated: number
}

export interface AgentVoucherQuery {
    page: number
    q: string
    state: VoucherState | ""
}

export interface AgentDayPoint {
    /** YYYY-MM-DD */
    date: string
    count: number
    amount: number
}

export interface AgentSalesPage {
    items: SoldVoucher[]
    total: number
    page: number
    limit: number
    /** The range used, YYYY-MM-DD (inclusive). */
    from: string
    to: string
    rangeCount: number
    rangeAmount: number
    /** What the agent hands to the owner for the range (everything sold). */
    rangeNet: number
    todayCount: number
    todayAmount: number
    allCount: number
    allAmount: number
    /** Vouchers given to this agent that nobody has used yet. */
    onHand: number
    series: AgentDayPoint[]
    currency: string
}

/** One agent's money for a range (owner's collections view). */
export interface AgentCollection {
    agentId: number
    name: string
    email: string
    phone: string
    photo?: string
    soldCount: number
    sold: number
    /** Everything sold: what the owner should collect. */
    expected: number
    /** Cash already received for periods inside the range. */
    collected: number
    /** expected - collected. */
    outstanding: number
}

export interface Collections {
    from: string
    to: string
    currency: string
    agents: AgentCollection[]
    sold: number
    expected: number
    collected: number
    outstanding: number
}

/** The individual sales behind an agent's takings (owner / manager view). */
export interface AgentSalesDetail {
    items: SoldVoucher[]
    count: number
    amount: number
    page: number
    limit: number
    from: string
    to: string
    currency: string
}

/** Cash an agent handed over for a period (recorded by a manager or the owner). */
export interface CollectionRecord {
    id: number
    agentId: number
    collectorId: number
    collectorName: string
    amount: number
    currency: string
    note: string
    from: string
    to: string
    createdAt: string
}

export interface CollectionRecordPage {
    items: CollectionRecord[]
    total: number
    from: string
    to: string
    currency: string
}

export interface NewCollectionRecord {
    amount: number
    from: string
    to: string
    note: string
}

type Range = { from: string; to: string }

export interface AgentSalesQuery {
    page: number
    q?: string
    from?: string
    to?: string
}

const unwrap = async <T,>(p: Promise<{ status: number; data: T; msg: string }>): Promise<T> => {
    const res = await p
    if (res.status >= 400) throw new Error(res.msg)
    return res.data
}

export const agentApi = {
    me: () => unwrap(Get<AgentMe>("agent/me", { silent: true })),
    sales: ({ page, q = "", from = "", to = "" }: AgentSalesQuery) => {
        const params = new URLSearchParams({ page: String(page), limit: "20" })
        if (q) params.set("q", q)
        if (from) params.set("from", from)
        if (to) params.set("to", to)
        return unwrap(Get<AgentSalesPage>(`agent/sales?${params}`))
    },
    vouchers: ({ page, q, state }: AgentVoucherQuery) =>
        unwrap(Get<AgentVoucherPage>(`agent/vouchers?${new URLSearchParams({ page: String(page), limit: "20", q, state })}`)),
    /** Returns a fresh session: every other device is signed out. */
    changePassword: (body: { currentPassword?: string; newPassword: string }) =>
        Post<{ token: string; expiresAt: number }, { currentPassword?: string; newPassword: string }>("auth/password", body),
}

export const agentKeys = {
    me: ["agent", "me"] as const,
    sales: (query: AgentSalesQuery) => ["agent", "sales", query] as const,
    vouchers: (query: AgentVoucherQuery) => ["agent", "vouchers", query] as const,
}

/** The owner's view of their agents' takings (/agents/*). */
export const collectionsApi = {
    list: ({ from, to }: Range) => unwrap(Get<Collections>(`agents/collections?${new URLSearchParams({ from, to })}`)),
    /** Every sale behind an agent's takings for the range, 50 a page. */
    sales: (agentId: number, { from, to }: Range, page = 1, q = "") =>
        unwrap(Get<AgentSalesDetail>(`agents/${agentId}/sales?${new URLSearchParams({ from, to, page: String(page), q })}`)),
    records: (agentId: number, { from, to }: Range) =>
        unwrap(Get<CollectionRecordPage>(`agents/${agentId}/collections?${new URLSearchParams({ from, to })}`)),
    record: (agentId: number, body: NewCollectionRecord) =>
        unwrap(Post<CollectionRecordPage, NewCollectionRecord>(`agents/${agentId}/collections`, body)),
}

export const collectionKeys = {
    list: (range: Range) => ["collections", "list", range] as const,
    sales: (agentId: number, range: Range, page: number, q: string) => ["collections", "sales", agentId, range, page, q] as const,
    records: (agentId: number, range: Range) => ["collections", "records", agentId, range] as const,
}

/** wa.me link: to a number when given (digits only), else the share sheet. */
export const whatsappLink = (text: string, phone?: string) => {
    const digits = (phone ?? "").replace(/\D/g, "")
    return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
}

export const money = (amount: number, currency = getCurrency()) => `${currency} ${Math.round(amount).toLocaleString()}`
