import { useEffect, useRef, useSyncExternalStore } from "react"
import { API_BASE_URL, freshToken, refreshSession } from "../api/index"
import { queryClient } from "../api/queryClient"
import { useAuthStore } from "../store/auth"
import { notifySms, notifyTrial, type SmsOutcome } from "../utils/notify"

/**
 * Live updates over Server-Sent Events (GET /stream).
 *
 * Pages load with normal HTTP calls first; this stream then "hydrates"
 * what is on screen. Events are tiny ({topic, action, data}) - an id and
 * a new status, or "refresh" - never whole lists, so a page re-fetches
 * only the page it shows. One connection per tab, opened while signed in.
 *
 * fetch() is used instead of EventSource so the Authorization header can
 * be sent (the token then never appears in URLs or proxy logs).
 */

export interface LiveEvent<T = any> {
    id: number
    topic: string
    action: string
    data?: T
    at: string
}

type Listener = (ev: LiveEvent) => void
export type LiveStatus = "off" | "connecting" | "open" | "retrying"

const listeners = new Map<string, Set<Listener>>()
let status: LiveStatus = "off"
const statusSubs = new Set<() => void>()
let lastId = 0
let abort: AbortController | null = null
let retryTimer: ReturnType<typeof setTimeout> | null = null
let attempt = 0
// Non-null while signed in. The token itself is read fresh at each
// connect (access tokens are renewed every ~15 minutes).
let activeToken: string | null = null
// When this tab's data started loading: the first connection asks for
// events since then (as an age, so clock differences don't matter).
let loadStartedAt = typeof performance !== "undefined" ? performance.timeOrigin : Date.now()

const setStatus = (s: LiveStatus) => {
    if (status === s) return
    status = s
    statusSubs.forEach(f => f())
}

const emit = (topic: string, ev: LiveEvent) => {
    listeners.get(topic)?.forEach(f => { try { f(ev) } catch { /* a page's handler must not stop the stream */ } })
    listeners.get("*")?.forEach(f => { try { f(ev) } catch { /* ignore */ } })
}

/** Subscribe to a topic ("payment", "voucher"…, or "*" for all). Returns unsubscribe. */
export const onLive = (topic: string, fn: Listener): (() => void) => {
    if (!listeners.has(topic)) listeners.set(topic, new Set())
    listeners.get(topic)!.add(fn)
    return () => { listeners.get(topic)?.delete(fn) }
}

export const liveStatus = () => status
export const isLive = () => status === "open"

// ---- Cache hydration ------------------------------------------------------
// Which react-query keys each topic makes stale. Invalidation is batched
// (one refetch per key per burst), and only queries on screen refetch.

const TOPIC_KEYS: Record<string, readonly unknown[][]> = {
    router: [["router"], ["routers"], ["platform"]],
    payment: [["dashboard"]],
    // Fees taken from a business are the platform's income, so the super
    // admin's wallet and overview refresh as well.
    wallet: [["dashboard"], ["wallet"], ["platform", "wallet"], ["platform", "overview"]],
    transaction: [["dashboard"]],
    payout: [["dashboard"], ["platform"]],
    // Vouchers/sales/packages also reach the owner's agents (the server
    // fans these out to the team), so their caches refresh too.
    voucher: [["dashboard"], ["agent", "sales"], ["agent", "me"]],
    sale: [["dashboard"], ["agent", "sales"], ["agent", "me"], ["collections"]],
    "agent-sale": [["agent", "sales"], ["agent", "me"], ["collections"]],
    // A manager or the owner recorded (or removed) cash taken from an agent.
    "agent-collection": [["collections"], ["agent", "me"]],
    package: [["dashboard"]],
    // A trial starting/ending changes the router's live session counts.
    trial: [["router", "dashboard"]],
    support: [["platform"]],
}

// The router switcher shows online state from ["routers","list"]; stats
// arrive every poll, so refresh that list at most every 20s (it must agree with
// the router page, which refreshes on every one).
let lastListRefresh = 0

const pendingKeys = new Map<string, unknown[]>()
let flushTimer: ReturnType<typeof setTimeout> | null = null
const queueInvalidate = (keys: readonly unknown[][]) => {
    keys.forEach(k => pendingKeys.set(JSON.stringify(k), k))
    if (flushTimer) return
    flushTimer = setTimeout(() => {
        flushTimer = null
        const batch = [...pendingKeys.values()]
        pendingKeys.clear()
        batch.forEach(queryKey => queryClient.invalidateQueries({ queryKey, refetchType: "active" }))
    }, 300)
}

const hydrate = (ev: LiveEvent) => {
    const keys = TOPIC_KEYS[ev.topic]
    if (!keys) return
    // Router stats arrive every poll; those only matter for the router
    // pages, which listen themselves - skip the broad invalidation.
    if (ev.topic === "router" && ev.action === "stats") {
        const now = Date.now()
        if (now - lastListRefresh > 20_000) {
            lastListRefresh = now
            queueInvalidate([["router", "dashboard"], ["routers", "list"]])
        } else queueInvalidate([["router", "dashboard"]])
        return
    }
    queueInvalidate(keys)
}

// ---- Connection ------------------------------------------------------------

const parseFrame = (frame: string) => {
    let event = "message"
    let id = ""
    const data: string[] = []
    for (const line of frame.split("\n")) {
        if (!line || line.startsWith(":")) continue
        const i = line.indexOf(":")
        const field = i < 0 ? line : line.slice(0, i)
        const value = i < 0 ? "" : line.slice(i + 1).replace(/^ /, "")
        if (field === "event") event = value
        else if (field === "data") data.push(value)
        else if (field === "id") id = value
    }
    return { event, id, data: data.join("\n") }
}

const handleFrame = (frame: string) => {
    const { event, id, data } = parseFrame(frame)
    if (!data) return
    let payload: any
    try { payload = JSON.parse(data) } catch { return }

    if (event === "hello") {
        emit("hello", { id: 0, topic: "hello", action: "hello", data: payload, at: new Date().toISOString() })
        return
    }
    if (event === "resync") {
        // Missed more than the server keeps: refetch what is on screen.
        queryClient.invalidateQueries({ refetchType: "active" })
        emit("resync", { id: 0, topic: "resync", action: "resync", at: new Date().toISOString() })
        return
    }
    const ev = payload as LiveEvent
    if (id) lastId = Number(id) || lastId
    hydrate(ev)
    // Voucher texts: say whether the customer really got their code.
    if (ev.topic === "sms" && ev.data) notifySms(ev.data as SmsOutcome)
    // Free trials starting / ending on the owner's hotspots.
    if (ev.topic === "trial" && ev.data) notifyTrial(ev.action, ev.data as { message?: string })
    emit(ev.topic, ev)
}

const scheduleRetry = () => {
    if (!activeToken) return
    setStatus("retrying")
    attempt++
    // 1s, 2s, 4s… up to 30s, with jitter so tabs do not reconnect in step.
    const delay = Math.min(30_000, 1000 * 2 ** Math.min(attempt - 1, 5)) * (0.7 + Math.random() * 0.6)
    retryTimer = setTimeout(connect, delay)
}

async function connect() {
    retryTimer = null
    if (!activeToken) return
    const token = await freshToken()
    if (!token || !activeToken) {
        // Couldn't renew (offline?): try again later.
        if (activeToken) scheduleRetry()
        return
    }
    abort?.abort()
    const ctrl = new AbortController()
    abort = ctrl
    setStatus("connecting")
    try {
        const age = lastId ? 0 : Math.max(0, Math.round(Date.now() - loadStartedAt))
        const res = await fetch(`${API_BASE_URL}/stream${age ? `?age=${age}` : ""}`, {
            headers: {
                Accept: "text/event-stream",
                Authorization: `Bearer ${token}`,
                ...(lastId ? { "Last-Event-ID": String(lastId) } : {}),
            },
            signal: ctrl.signal,
            cache: "no-store",
        })
        if (res.status === 401) {
            // Token expired or revoked: renew once and reconnect, or stop
            // if the session is over (refreshSession signs out then).
            if (await refreshSession()) { scheduleRetry(); return }
            setStatus("off")
            return
        }
        if (res.status === 403) {
            // Suspended / not allowed: stop; the next sign-in starts again.
            setStatus("off")
            return
        }
        if (!res.ok || !res.body) throw new Error(`stream ${res.status}`)
        setStatus("open")
        attempt = 0
        const reader = res.body.getReader()
        const decoder = new TextDecoder()
        let buf = ""
        for (;;) {
            const { value, done } = await reader.read()
            if (done) break
            buf += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n")
            let cut: number
            while ((cut = buf.indexOf("\n\n")) >= 0) {
                handleFrame(buf.slice(0, cut))
                buf = buf.slice(cut + 2)
            }
        }
        throw new Error("stream closed")
    } catch {
        if (ctrl.signal.aborted || abort !== ctrl) return
        scheduleRetry()
    }
}

let startedOnce = false

const stop = () => {
    activeToken = null
    abort?.abort()
    abort = null
    if (retryTimer) clearTimeout(retryTimer)
    retryTimer = null
    lastId = 0
    attempt = 0
    setStatus("off")
}

const start = (token: string) => {
    if (activeToken === token && status !== "off") return
    const firstStart = activeToken === null && lastId === 0 && status === "off" && !startedOnce
    stop()
    startedOnce = true
    // A later sign-in: the pages load from now (minus a little slack).
    if (!firstStart) loadStartedAt = Date.now() - 2000
    activeToken = token
    connect()
}

// Reconnect straight away when the network comes back.
if (typeof window !== "undefined") {
    window.addEventListener("online", () => {
        if (activeToken && status === "retrying") {
            if (retryTimer) clearTimeout(retryTimer)
            attempt = 0
            connect()
        }
    })
}

// ---- React hooks -------------------------------------------------------------

/** Keeps one stream open while signed in. Mount once (App). */
export const useLiveConnection = () => {
    // Keyed on the signed-in account, not the token: token renewals must
    // not tear the stream down (the server ends it when the token lapses
    // and connect() picks up the new one, resuming via Last-Event-ID).
    const uid = useAuthStore(s => (s.token ? s.user?.email ?? "signed-in" : null))
    useEffect(() => {
        if (uid) start(uid)
        else stop()
    }, [uid])
    useEffect(() => () => stop(), [])
}

/** Current connection status (re-renders on change). */
export const useLiveStatus = () =>
    useSyncExternalStore(
        cb => { statusSubs.add(cb); return () => statusSubs.delete(cb) },
        () => status,
        () => status,
    )

/**
 * Run `handler` on events of the given topics, debounced (a burst of
 * events triggers one call). Pages that keep their own state use it to
 * reload the page they show; "resync" always triggers it.
 */
export const useLive = (topics: string[], handler: (ev: LiveEvent) => void, debounceMs = 250) => {
    const ref = useRef(handler)
    ref.current = handler
    const key = topics.join(",")
    useEffect(() => {
        let t: ReturnType<typeof setTimeout> | null = null
        let last: LiveEvent | null = null
        const fire = (ev: LiveEvent) => {
            last = ev
            if (debounceMs <= 0) { ref.current(ev); return }
            if (t) clearTimeout(t)
            t = setTimeout(() => { t = null; if (last) ref.current(last) }, debounceMs)
        }
        const offs = [...key.split(","), "resync"].map(tp => onLive(tp, fire))
        return () => { offs.forEach(f => f()); if (t) clearTimeout(t) }
    }, [key, debounceMs])
}

/**
 * Resolves when a "payment" event for `reference` arrives (the payment
 * settled), or never. Used to end payment polling early.
 */
export const waitForPaymentEvent = (reference: string): { promise: Promise<LiveEvent>; cancel: () => void } => {
    let off = () => {}
    const promise = new Promise<LiveEvent>(resolve => {
        off = onLive("payment", ev => {
            if (ev.data?.reference === reference) { off(); resolve(ev) }
        })
    })
    return { promise, cancel: () => off() }
}
