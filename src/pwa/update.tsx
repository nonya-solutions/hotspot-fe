import { useEffect, useRef } from "react"
import { useLocation } from "react-router"
import { toast } from "react-toastify"
import { ArrowClockwiseIcon, SparkleIcon } from "@phosphor-icons/react"
import { dehydrate, hydrate, type DehydratedState } from "@tanstack/react-query"
import { queryClient } from "../api/queryClient"
import { isMoving, reloadFresh } from "./fresh"

/**
 * Keeps open tabs (and the installed app) on the latest NonyFi, without
 * anyone having to hard-refresh.
 *
 * Data is always live (the SSE stream refreshes what is on screen); this
 * module handles new versions of the app itself:
 *   - a new version is noticed by the service worker (src/sw.ts), which
 *     takes over at once - so any normal refresh or reopen gets it - and,
 *     independently, by comparing the live index.html with this page's
 *     bundle (some browsers, iOS especially, re-check the worker lazily);
 *   - the page on screen then switches over at a calm moment: straight
 *     away if the app is in the background, at the next page change, or
 *     when "Update" is tapped on the small notice - never mid-form;
 *   - the switch carries over what was on screen: the page, its scroll
 *     position and the data already loaded are handed to the new version,
 *     which shows them at once (no blank screen, no loading) and then
 *     says it was updated. The live stream refreshes anything newer.
 * New versions are looked for every 5 minutes, at every page change,
 * when the app comes back to the foreground and when the connection
 * returns.
 */

/** A newer version is live; this page still runs the old one. */
let outdated = false
let lastCheck = 0

/** The bundle this page runs, e.g. "/assets/index-Cq5BZldr.js". */
const runningBundle = () =>
    document.querySelector<HTMLScriptElement>('script[type="module"][src*="/assets/index-"]')?.getAttribute("src") ?? ""

/**
 * Looks for a new version (at most once a minute): asks the service
 * worker to re-check, and reads the live index.html (the query string
 * keeps the worker's cached copy out of it).
 */
const check = () => {
    if (Date.now() - lastCheck < 60_000 || outdated || !navigator.onLine) return
    lastCheck = Date.now()
    navigator.serviceWorker?.getRegistration().then(r => r?.update()).catch(() => { /* offline */ })
    const mine = runningBundle()
    if (!mine || import.meta.env.DEV) return
    fetch(`/index.html?version-check=${Date.now()}`, { cache: "no-store" })
        .then(r => (r.ok ? r.text() : ""))
        .then(html => {
            const live = html.match(/\/assets\/index-[\w-]+\.js/)?.[0]
            if (live && live !== mine) newVersion()
        })
        .catch(() => { /* offline */ })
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

/** Switches this page to the new version, keeping what is on screen. */
const apply = () => {
    if (!outdated || isMoving()) return
    handOver()
    reloadFresh()
}

/** A newer version is live: switch now if nobody is looking, else offer. */
const newVersion = () => {
    if (outdated) return
    outdated = true
    if (document.visibilityState === "hidden") return apply()
    toast(<UpdateNotice />, { toastId: "app-update", autoClose: false, closeOnClick: false, icon: false })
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
 * Mounted once inside the router: switches to a newer version when the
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
        if (outdated) apply()
        else check()
    }, [pathname])
}

const UpdateNotice = () => (
    <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">A new version of NonyFi is ready</p>
            <p className="text-xs opacity-70">It switches over when you change page, or tap Update.</p>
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

if (typeof window !== "undefined") {
    const sw = "serviceWorker" in navigator ? navigator.serviceWorker : null
    if (sw) {
        const hadController = Boolean(sw.controller)
        // A new worker took over this page: a new version is live.
        sw.addEventListener("controllerchange", () => {
            if (hadController) newVersion()
        })
        // A worker from before this change may sit waiting: let it in.
        sw.ready.then(r => r.waiting?.postMessage({ type: "SKIP_WAITING" })).catch(() => { /* none */ })
    }

    // A page's file didn't download. Usually a new deploy no longer has it:
    // reload once to get the new version. Offline, or if that was just
    // tried, the page says so instead (components/PageBoundary.tsx).
    window.addEventListener("vite:preloadError", e => {
        const KEY = "nonyfi.update.retriedAt"
        if (!navigator.onLine || Date.now() - Number(sessionStorage.getItem(KEY) || 0) < 60_000) return
        sessionStorage.setItem(KEY, String(Date.now()))
        e.preventDefault()
        outdated = true
        apply()
    })

    setInterval(check, 5 * 60_000)
    window.addEventListener("online", check)
    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") check()
        else apply()
    })
    window.addEventListener("load", () => setTimeout(check, 10_000))
}
