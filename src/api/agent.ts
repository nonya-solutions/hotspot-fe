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

export interface AgentPackage {
    id: number
    name: string
    price: number
    currency: string
    duration: string
    dataLimit: string
    speedLimit: string
    /** Printed vouchers of this package not sold yet. */
    stock: number
}

export interface AgentRouter {
    id: number
    name: string
}

export interface SoldVoucher {
    id: number
    code: string
    package: string
    price: number
    currency: string
    duration: string
    expiresOn: string
    connectUrl: string
    phone: string
    payerName: string
    soldAt: string
}

export interface AgentSalesPage {
    items: SoldVoucher[]
    total: number
    page: number
    limit: number
    todayCount: number
    todayAmount: number
    allCount: number
    allAmount: number
    currency: string
}

export interface SellRequest {
    packageId?: number
    voucherCode?: string
    phone?: string
    name?: string
    routerId?: number
}

const unwrap = async <T,>(p: Promise<{ status: number; data: T; msg: string }>): Promise<T> => {
    const res = await p
    if (res.status >= 400) throw new Error(res.msg)
    return res.data
}

export const agentApi = {
    me: () => unwrap(Get<AgentMe>("agent/me", { silent: true })),
    packages: () => unwrap(Get<AgentPackage[]>("agent/packages")),
    routers: () => unwrap(Get<AgentRouter[]>("agent/routers")),
    sell: (body: SellRequest) => unwrap(Post<SoldVoucher, SellRequest>("agent/sell", body)),
    sales: (page: number, q = "") =>
        unwrap(Get<AgentSalesPage>(`agent/sales?page=${page}&limit=20${q ? `&q=${encodeURIComponent(q)}` : ""}`)),
    /** Returns a fresh session: every other device is signed out. */
    changePassword: (body: { currentPassword?: string; newPassword: string }) =>
        Post<{ token: string; expiresAt: number }, { currentPassword?: string; newPassword: string }>("auth/password", body),
}

export const agentKeys = {
    me: ["agent", "me"] as const,
    packages: ["agent", "packages"] as const,
    routers: ["agent", "routers"] as const,
    sales: (page: number, q: string) => ["agent", "sales", page, q] as const,
}

/** wa.me link: to a number when given (digits only), else the share sheet. */
export const whatsappLink = (text: string, phone?: string) => {
    const digits = (phone ?? "").replace(/\D/g, "")
    return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
}

export const money = (amount: number, currency = getCurrency()) => `${currency} ${Math.round(amount).toLocaleString()}`
