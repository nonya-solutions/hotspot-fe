import { Get, Post } from "./index"
import { getCurrency } from "../utils/currency"

/** Role of team members who use the agent portal (/agent). */
export const AGENT_ROLE = "Agent"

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
    todayCount: number
    todayAmount: number
    allCount: number
    allAmount: number
    /** Vouchers given to this agent that nobody has used yet. */
    onHand: number
    series: AgentDayPoint[]
    currency: string
}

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
    /** Returns a fresh session: every other device is signed out. */
    changePassword: (body: { currentPassword?: string; newPassword: string }) =>
        Post<{ token: string; expiresAt: number }, { currentPassword?: string; newPassword: string }>("auth/password", body),
}

export const agentKeys = {
    me: ["agent", "me"] as const,
    sales: (query: AgentSalesQuery) => ["agent", "sales", query] as const,
}

/** wa.me link: to a number when given (digits only), else the share sheet. */
export const whatsappLink = (text: string, phone?: string) => {
    const digits = (phone ?? "").replace(/\D/g, "")
    return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
}

export const money = (amount: number, currency = getCurrency()) => `${currency} ${Math.round(amount).toLocaleString()}`
