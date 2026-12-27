import { DeleteReq, Get, Post } from "./index"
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
    /** Spent by the agent in the range (transport, airtime…). */
    rangeExpenses: number
    /** rangeAmount - rangeExpenses: what the agent hands to the owner. */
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

export interface Expense {
    id: number
    agentId: number
    amount: number
    currency: string
    category: string
    note: string
    /** YYYY-MM-DD */
    spentOn: string
    createdAt: string
}

export interface ExpensePage {
    items: Expense[]
    total: number
    from: string
    to: string
    currency: string
}

export interface NewExpense {
    amount: number
    category: string
    note: string
    /** YYYY-MM-DD */
    spentOn: string
}

export const EXPENSE_CATEGORIES = ["Transport", "Airtime", "Food", "Printing", "Other"] as const

/** One agent's money for a range (owner's collections view). */
export interface AgentCollection {
    agentId: number
    name: string
    email: string
    phone: string
    soldCount: number
    sold: number
    expenses: number
    /** sold - expenses: what the owner should collect. */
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
    expenses: number
    expected: number
    collected: number
    outstanding: number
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
    /** The owner may remove any record, a manager only their own. */
    canRemove: boolean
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
    expenses: ({ from, to }: Range) => unwrap(Get<ExpensePage>(`agent/expenses?${new URLSearchParams({ from, to })}`)),
    addExpense: (body: NewExpense) => unwrap(Post<Expense, NewExpense>("agent/expenses", body)),
    deleteExpense: (id: number) => unwrap(DeleteReq<null>(`agent/expenses/${id}`)),
    /** Returns a fresh session: every other device is signed out. */
    changePassword: (body: { currentPassword?: string; newPassword: string }) =>
        Post<{ token: string; expiresAt: number }, { currentPassword?: string; newPassword: string }>("auth/password", body),
}

export const agentKeys = {
    me: ["agent", "me"] as const,
    sales: (query: AgentSalesQuery) => ["agent", "sales", query] as const,
    expenses: (range: Range) => ["agent", "expenses", range] as const,
}

/** The owner's view of their agents' takings (/agents/*). */
export const collectionsApi = {
    list: ({ from, to }: Range) => unwrap(Get<Collections>(`agents/collections?${new URLSearchParams({ from, to })}`)),
    expenses: (agentId: number, { from, to }: Range) =>
        unwrap(Get<ExpensePage>(`agents/${agentId}/expenses?${new URLSearchParams({ from, to })}`)),
    remove: (agentId: number, expenseId: number) => unwrap(DeleteReq<null>(`agents/${agentId}/expenses/${expenseId}`)),
    records: (agentId: number, { from, to }: Range) =>
        unwrap(Get<CollectionRecordPage>(`agents/${agentId}/collections?${new URLSearchParams({ from, to })}`)),
    record: (agentId: number, body: NewCollectionRecord) =>
        unwrap(Post<CollectionRecordPage, NewCollectionRecord>(`agents/${agentId}/collections`, body)),
    removeRecord: (agentId: number, recordId: number) => unwrap(DeleteReq<null>(`agents/${agentId}/collections/${recordId}`)),
}

export const collectionKeys = {
    list: (range: Range) => ["collections", "list", range] as const,
    expenses: (agentId: number, range: Range) => ["collections", "expenses", agentId, range] as const,
    records: (agentId: number, range: Range) => ["collections", "records", agentId, range] as const,
}

/** wa.me link: to a number when given (digits only), else the share sheet. */
export const whatsappLink = (text: string, phone?: string) => {
    const digits = (phone ?? "").replace(/\D/g, "")
    return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
}

export const money = (amount: number, currency = getCurrency()) => `${currency} ${Math.round(amount).toLocaleString()}`
