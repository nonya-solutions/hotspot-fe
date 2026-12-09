import { useEffect, useRef } from "react"
import { useLocation } from "react-router"
import { toast } from "react-toastify"
import { ArrowClockwiseIcon, SparkleIcon } from "@phosphor-icons/react"
import { dehydrate, hydrate, type DehydratedState } from "@tanstack/react-query"
import { queryClient } from "../api/queryClient"

/**
 * Keeps open tabs (and the installed app) on the latest NonyFi.
 *
 * Data is always live (the SSE stream refreshes what is on screen); this
 * module handles new versions of the app itself:
 *   - the service worker (src/sw.ts) downloads a new version in the
 *     background and waits;
 *   - if the app is in the background, it switches over quietly, so the
 *     person comes back to the new version without noticing;
 *   - if they are using it, the switch happens at the next page change
 *     (or straight away if they tap "Update" on the small notice), never
 *     in the middle of a form;
 *   - the switch carries over what was on screen: the page, its scroll
 *     position and the data already loaded are handed to the new version,
 *     which shows them at once (no blank screen, no loading) and then
 *     says it was updated. The live stream refreshes anything newer.
 * New versions are looked for every 15 minutes, when the app comes back
 * to the foreground and when the connection returns.
 */

let waiting: ServiceWorker | null = null
let requested = false
// The new version already took over (it does when an old tab is open);
// switching is then just a reload with the handover.
let tookOver = false
let lastCheck = 0

/** Asks the server for a new version (at most once a minute). */
const check = () => {
    if (!("serviceWorker" in navigator) || Date.now() - lastCheck < 60_000) return
    lastCheck = Date.now()
    navigator.serviceWorker.getRegistration().then(r => r?.update()).catch(() => { /* offline */ })
}

const HANDOVER_KEY = "nonyfi.update.handover"

interface Handover {
    path: string
    scroll: number
    cache: DehydratedState
    at: number
}

/** The scrolling area of the dashboards (the page itself elsewhere). */
const scroller = () => document.querySelector("main") ?? document.scrollingElement

/** Saves what is on screen for the new version to pick up. */
const handOver = () => {
    try {
        const h: Handover = {
            path: location.pathname + location.search,
            scroll: scroller()?.scrollTop ?? 0,
            cache: dehydrate(queryClient, { shouldDehydrateQuery: q => q.state.status === "success" }),
            at: Date.now(),
        }
        sessionStorage.setItem(HANDOVER_KEY, JSON.stringify(h))
    } catch {
        /* too big or storage blocked: the new version loads its data itself */
    }
}

const apply = () => {
    if (!waiting && !tookOver) return
    requested = true
    handOver()
    if (tookOver) window.location.reload()
    else waiting!.postMessage({ type: "SKIP_WAITING" })
}

/**
 * Called before the app renders: fills the data cache from the previous
 * version so the new one paints the same screen straight away.
 */
const pending = (() => {
    try {
        const raw = sessionStorage.getItem(HANDOVER_KEY)
        if (!raw) return null
        sessionStorage.removeItem(HANDOVER_KEY)
        const h = JSON.parse(raw) as Handover
        if (Date.now() - h.at > 60_000) return null
        hydrate(queryClient, h.cache)
        return h
    } catch {
        return null
    }
})()

const UpdatedNotice = () => (
    <div className="flex items-center gap-3">
        <SparkleIcon size={18} weight="fill" className="text-primary shrink-0" />
        <div className="min-w-0">
            <p className="text-sm font-semibold">NonyFi was updated</p>
            <p className="text-xs opacity-70">You're on the latest version.</p>
        </div>
    </div>
)

/**
 * Mounted once inside the router: applies a waiting version when the
 * person moves to another page, and finishes a handover (scroll position
 * and the "updated" notice) after one.
 */
export const useAppUpdates = () => {
    const { pathname } = useLocation()
    const first = useRef(true)

    useEffect(() => {
        if (!pending) return
        const restore = () => scroller()?.scrollTo({ top: pending.scroll })
        requestAnimationFrame(() => requestAnimationFrame(restore))
        toast(<UpdatedNotice />, { toastId: "app-updated", icon: false, autoClose: 4000 })
        // Anything that changed during the switch arrives from the API.
        queryClient.invalidateQueries({ refetchType: "active" })
    }, [])

    useEffect(() => {
        if (first.current) { first.current = false; return }
        if (waiting || tookOver) apply()
        else check()
    }, [pathname])
}

const UpdateNotice = () => (
    <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">A new version of NonyFi is ready</p>
            <p className="text-xs opacity-70">It switches over when you change page, or now.</p>
        </div>
        <button
            type="button"
            onClick={apply}
            className="h-9 shrink-0 rounded-lg bg-primary px-3.5 text-xs font-semibold text-white flex items-center gap-1.5"
        >
            <ArrowClockwiseIcon size={14} weight="bold" /> Update
        </button>
        <button type="button" onClick={() => toast.dismiss("app-update")} className="h-9 shrink-0 rounded-lg px-2 text-xs opacity-70">
            Later
        </button>
    </div>
)

const offer = (w: ServiceWorker) => {
    waiting = w
    if (document.visibilityState === "hidden") return apply()
    toast(<UpdateNotice />, { toastId: "app-update", autoClose: false, closeOnClick: false, icon: false })
}

if ("serviceWorker" in navigator) {
    const sw = navigator.serviceWorker
    const hadController = Boolean(sw.controller)

    // The service worker asks whether this tab handles updates itself.
    sw.addEventListener("message", e => {
        if (e.data?.type === "UPDATE_AWARE?") e.ports[0]?.postMessage(true)
    })

    let reloaded = false
    sw.addEventListener("controllerchange", () => {
        // First install: nothing old to replace.
        if (!hadController || reloaded) return
        reloaded = true
        if (requested) return window.location.reload()
        // Took over on its own: still switch at a calm moment.
        tookOver = true
        if (document.visibilityState === "hidden") apply()
        else toast(<UpdateNotice />, { toastId: "app-update", autoClose: false, closeOnClick: false, icon: false })
    })

    const watch = (r: ServiceWorkerRegistration) => {
        if (r.waiting && sw.controller) offer(r.waiting)
        r.addEventListener("updatefound", () => {
            const next = r.installing
            next?.addEventListener("statechange", () => {
                if (next.state === "installed" && sw.controller) offer(next)
            })
        })
    }
    sw.ready.then(watch).catch(() => { /* no service worker */ })

    setInterval(check, 15 * 60_000)
    window.addEventListener("online", check)
    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") check()
        else if (waiting || tookOver) apply()
    })
}
