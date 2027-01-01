import type { Query } from "@tanstack/react-query"
import { queryClient } from "./queryClient"
import { BASE_KEY, useAuthStore } from "../store/auth"
import { useRouterStore } from "../store/router"

/**
 * Keeps the last answers on this device, so opening NonyFi (or switching
 * router) shows the last known figures at once while fresh ones load behind
 * them, instead of placeholders.
 *
 *  - One copy per account and router; never mixed.
 *  - Everything brought back counts as out of date: whatever is on screen is
 *    fetched again straight away.
 *  - Signing out deletes it all. Nothing is kept while a super admin visits
 *    someone's console, and secrets and settings are never kept (see KEEP).
 */

const PREFIX = "nonyfi.kept."
/** Raise when an answer changes shape in a way old pages can't show. */
const VERSION = 1
const MAX_AGE_MS = 7 * 24 * 60 * 60_000
/** Small enough to read and write in a blink on a slow phone. */
const MAX_CHARS = 400_000
const MAX_COPIES = 4

// What may be kept: by the first part of the key, and the second if listed.
const KEEP: Record<string, readonly string[] | true> = {
    "app-config": true,
    dashboard: true,
    page: true,
    agent: true,
    collections: true,
    notifications: true,
    payments: ["config"],
    pppoe: ["access", "list", "plans"],
    public: ["contact"],
    router: ["dashboard", "analytics"],
    routers: ["list"],
    platform: ["overview", "tenants", "routers", "payouts", "support", "wallet"],
}
const keepable = (q: Query) => {
    const [a, b] = q.queryKey as [string, string?]
    const rule = KEEP[a]
    return q.state.status === "success" && q.state.data !== undefined && (rule === true || Boolean(rule?.includes(b ?? "")))
}

interface Copy { v: number; at: number; items: [key: readonly unknown[], data: unknown, at: number][] }

// Leaving a visited console puts the super admin's sign-in back before the
// page goes away: that page's data must still not be saved as theirs.
const visiting = useAuthStore.getState().home !== null
let off = visiting

const nameFor = (router: number | null) => {
    const { user, token, home } = useAuthStore.getState()
    return off || home || !token || !user?.ID ? null : `${PREFIX}${user.ID}.${router ?? 0}`
}

const copies = () => Object.keys(localStorage).filter(k => k.startsWith(PREFIX))

/** Deletes every copy on this device. */
export const forgetKept = () => {
    try { copies().forEach(k => localStorage.removeItem(k)) } catch { /* storage blocked */ }
}

/** A saved answer may be what broke the page: drop them until it reloads. */
export const distrustKept = () => { off = true; forgetKept() }

const save = () => {
    const name = nameFor(useRouterStore.getState().activeRouterId)
    if (!name) return
    try {
        // Signed out (or someone else signed in) in another tab.
        const signedIn = JSON.parse(localStorage.getItem(BASE_KEY) ?? "null")?.state
        if (!signedIn?.token || signedIn.user?.ID !== useAuthStore.getState().user?.ID) return

        const parts: string[] = []
        let size = 0
        const newest = queryClient.getQueryCache().getAll().filter(keepable).sort((a, b) => b.state.dataUpdatedAt - a.state.dataUpdatedAt)
        for (const q of newest) {
            const s = JSON.stringify([q.queryKey, q.state.data, q.state.dataUpdatedAt])
            if (size + s.length > MAX_CHARS) continue
            size += s.length
            parts.push(s)
        }
        if (!parts.length) return
        const others = copies().filter(k => k !== name)
        if (others.length >= MAX_COPIES) {
            const at = (k: string) => Number(/"at":(\d+)/.exec((localStorage.getItem(k) ?? "").slice(0, 60))?.[1] ?? 0)
            others.sort((a, b) => at(a) - at(b)).slice(0, others.length - MAX_COPIES + 1).forEach(k => localStorage.removeItem(k))
        }
        localStorage.setItem(name, `{"v":${VERSION},"at":${Date.now()},"items":[${parts.join(",")}]}`)
    } catch {
        forgetKept() // full or blocked: do without
    }
}

const restore = () => {
    const name = nameFor(useRouterStore.getState().activeRouterId)
    if (!name) return
    try {
        const copy = JSON.parse(localStorage.getItem(name) ?? "null") as Copy | null
        if (!copy || copy.v !== VERSION) return
        const cache = queryClient.getQueryCache()
        for (const [queryKey, data, at] of copy.items) {
            if (Date.now() - at > MAX_AGE_MS) continue
            if ((cache.find({ queryKey })?.state.dataUpdatedAt ?? 0) >= at) continue
            queryClient.setQueryData(queryKey, data, { updatedAt: at })
            cache.find({ queryKey })?.invalidate()
        }
    } catch {
        forgetKept()
    }
}

/** Runs `change` (which moves to another router and drops the old one's
 *  data), keeping the old router's answers and bringing back the new one's. */
export const swapKept = (change: () => void) => {
    save()
    change()
    restore()
}

/** Once, before the first screen is drawn. */
export const startKept = () => {
    restore()

    let timer: ReturnType<typeof setTimeout> | null = null
    queryClient.getQueryCache().subscribe(ev => {
        if (timer || ev.type !== "updated" || ev.action.type !== "success" || !keepable(ev.query)) return
        timer = setTimeout(() => {
            timer = null
            if ("requestIdleCallback" in window) requestIdleCallback(save, { timeout: 2000 })
            else save()
        }, 4000)
    })
    // Phones close apps without warning: this is the last reliable moment.
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") save() })

    useAuthStore.subscribe((now, before) => {
        if ((before.token && !now.token) || (before.user?.ID && now.user?.ID && before.user.ID !== now.user.ID && !now.home && !before.home)) forgetKept()
    })
}
