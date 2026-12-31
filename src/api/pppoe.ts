import { useQuery } from "@tanstack/react-query"
import { DeleteReq, Get, Post, Put } from "."
import { unwrap } from "./routers"
import type { Package } from "../pages/admin/packages"
import type { PackageFormValues } from "../forms/package"

/* Mirrors api/modules/router/pppoe_api.go and modules/payments/pppoe.go. */

export interface PPPoEUser {
    id: number
    name: string
    phone: string
    username: string
    address: string
    packageId: number
    packageName: string
    /** Paid up until (ISO); null until the first sign-in when billing starts then. */
    expiresAt: string | null
    /** Opens the customer's own payment page: /pay/<payKey>. */
    payKey: string
    disabled: boolean
    online: boolean
    ip: string
    routerId: number | null
    seenAt: string | null
    usedBytes: number
    /** 0 = unlimited. */
    limitBytes: number
}

export interface PPPoERouter {
    id: number
    name: string
    enabled: boolean
}

export type BillingStart = "now" | "first_use" | "payment"

export interface PPPoEInput {
    name: string
    phone: string
    /** Empty on a new account: an account number is made. */
    username: string
    /** Empty: made for you on a new account, unchanged on an edit. */
    password: string
    address: string
    packageId: number
    /** New accounts only. */
    starts: BillingStart
}

/** What a customer sees on their payment page. */
export interface PPPoEPage {
    business: string
    name: string
    username: string
    plan: string
    duration: string
    price: number
    currency: string
    expiresAt: string | null
    /** Why it can't be paid here now ("" = it can). */
    reason: string
    phoneExample: string
}

export interface PPPoEPayment {
    reference: string
    token?: string
    status: "pending" | "processing" | "successful" | "failed" | "canceled"
    message: string
    checkoutUrl?: string
    promptHelp?: string[]
}

export const pppoeKeys = {
    all: ["pppoe"] as const,
    access: ["pppoe", "access"] as const,
    list: ["pppoe", "list"] as const,
    plans: ["pppoe", "plans"] as const,
}

export const pppoeApi = {
    access: () => unwrap(Get<{ allowed: boolean }>("pppoe/access", { silent: true })),
    list: () => unwrap(Get<{ users: PPPoEUser[]; routers: PPPoERouter[]; cashFeePercent: number }>("pppoe")),
    create: (body: PPPoEInput) => unwrap(Post<{ user: PPPoEUser; password: string }, PPPoEInput>("pppoe", body)),
    update: (id: number, body: PPPoEInput) => unwrap(Put<PPPoEUser, PPPoEInput>(`pppoe/${id}`, body)),
    login: (id: number) => unwrap(Get<{ username: string; password: string }>(`pppoe/${id}/login`)),
    renew: (id: number) => unwrap(Post<PPPoEUser, Record<string, never>>(`pppoe/${id}/renew`, {})),
    pause: (id: number, paused: boolean) => unwrap(Put<PPPoEUser, { paused: boolean }>(`pppoe/${id}/paused`, { paused })),
    remove: (id: number) => unwrap(DeleteReq<null>(`pppoe/${id}`)),
    // The router is set up while this waits.
    switchRouter: (id: number, enabled: boolean) =>
        unwrap(Post<PPPoERouter, { enabled: boolean }>(`pppoe/router/${id}`, { enabled }, { timeoutMs: 90000 })),

    plans: async () => (await unwrap(Get<{ packages: Package[] }>("packages?service=pppoe"))).packages ?? [],
    savePlan: (id: number | null, values: PackageFormValues) => {
        const body = { ...values, service: "pppoe" }
        return unwrap(id ? Put<Package, typeof body>(`packages/${id}`, body) : Post<Package, typeof body>("packages", body))
    },

    page: (key: string) => unwrap(Get<PPPoEPage>(`public/pppoe/${encodeURIComponent(key)}`, { silent: true })),
    pay: (key: string, phone: string) =>
        unwrap(Post<PPPoEPayment, { phone: string }>(`public/pppoe/${encodeURIComponent(key)}/pay`, { phone }, { silent: true, timeoutMs: 45000, retries: 0 })),
    payment: (key: string, reference: string, token: string) =>
        unwrap(Get<PPPoEPayment>(`public/pppoe/${encodeURIComponent(key)}/pay/${encodeURIComponent(reference)}?t=${encodeURIComponent(token)}`, { silent: true })),
}

/** Whether the super admin has switched PPPoE on for this account. */
export const usePPPoEAccess = (enabled = true) =>
    useQuery({ queryKey: pppoeKeys.access, queryFn: pppoeApi.access, enabled, staleTime: 5 * 60_000 }).data?.allowed ?? false
