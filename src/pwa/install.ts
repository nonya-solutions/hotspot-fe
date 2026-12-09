import { useSyncExternalStore } from "react"

/**
 * Captures the browser's install prompt as early as possible (this module
 * is imported first thing in main.tsx; the event can fire before React
 * mounts) so our own install modal can trigger it later.
 *
 * iOS Safari has no install prompt at all; there the modal shows the
 * "Share → Add to Home Screen" steps instead.
 */

interface BeforeInstallPromptEvent extends Event {
    prompt: () => Promise<void>
    userChoice: Promise<{ outcome: "accepted" | "dismissed" }>
}

const DISMISS_KEY = "nonyfi.install.dismissedAt"
const INSTALLED_KEY = "nonyfi.install.done"
const SNOOZE_MS = 14 * 24 * 60 * 60 * 1000

let deferred: BeforeInstallPromptEvent | null = null
const subs = new Set<() => void>()
const notify = () => subs.forEach(f => f())

export const isStandalone = () =>
    typeof window !== "undefined" &&
    (window.matchMedia?.("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true)

export const isIOS = () =>
    typeof navigator !== "undefined" &&
    (/iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1))

if (typeof window !== "undefined") {
    window.addEventListener("beforeinstallprompt", e => {
        e.preventDefault() // we show our own modal instead of the mini-infobar
        deferred = e as BeforeInstallPromptEvent
        notify()
    })
    window.addEventListener("appinstalled", () => {
        deferred = null
        localStorage.setItem(INSTALLED_KEY, "1")
        notify()
    })
}


export const canPrompt = () => deferred !== null

/** Shows the browser's install dialog. Resolves true if installed. */
export const promptInstall = async (): Promise<boolean> => {
    if (!deferred) return false
    const ev = deferred
    deferred = null
    notify()
    await ev.prompt()
    const { outcome } = await ev.userChoice
    if (outcome === "accepted") localStorage.setItem(INSTALLED_KEY, "1")
    return outcome === "accepted"
}

export const snooze = () => localStorage.setItem(DISMISS_KEY, String(Date.now()))

/** Should we offer installing right now? */
export const shouldOffer = () => {
    if (isStandalone() || localStorage.getItem(INSTALLED_KEY)) return false
    const at = Number(localStorage.getItem(DISMISS_KEY) || 0)
    if (Date.now() - at < SNOOZE_MS) return false
    return canPrompt() || isIOS()
}

/** Re-renders when the install prompt becomes (un)available. */
export const useInstallAvailable = () =>
    useSyncExternalStore(
        cb => { subs.add(cb); return () => subs.delete(cb) },
        () => deferred !== null,
        () => false,
    )

// ---- Already installed? ---------------------------------------------------
// Two signals, whichever comes first:
//   - the installed app writes a note when it runs; on Android and
//     desktop it shares storage with the browser, so the website knows at
//     once (iPhone keeps them apart - and can't switch to the app anyway);
//   - Chrome/Edge can say so directly (manifest related_applications +
//     getInstalledRelatedApps), once the installed app has the manifest
//     that lists itself.

const APP_SEEN_KEY = "nonyfi.app.seenAt"
const APP_SEEN_MS = 30 * 24 * 60 * 60 * 1000

export const isAndroid = () => typeof navigator !== "undefined" && /android/i.test(navigator.userAgent)

let installedApp = false
const installedSubs = new Set<() => void>()
const markInstalled = () => {
    if (installedApp) return
    installedApp = true
    installedSubs.forEach(f => f())
}

if (typeof window !== "undefined") {
    if (isStandalone()) {
        const seen = () => localStorage.setItem(APP_SEEN_KEY, String(Date.now()))
        seen()
        document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") seen() })
    } else if (!isIOS()) {
        const at = Number(localStorage.getItem(APP_SEEN_KEY) || 0)
        if (at && Date.now() - at < APP_SEEN_MS) installedApp = true
        const nav = navigator as Navigator & { getInstalledRelatedApps?: () => Promise<unknown[]> }
        nav.getInstalledRelatedApps?.()
            .then(apps => {
                if (apps.length > 0) {
                    localStorage.setItem(INSTALLED_KEY, "1")
                    markInstalled()
                }
            })
            .catch(() => { /* not supported */ })
    }
}

/** True when the NonyFi app is installed on this device (and this is the browser). */
export const useInstalledApp = () =>
    useSyncExternalStore(
        cb => { installedSubs.add(cb); return () => installedSubs.delete(cb) },
        () => installedApp,
        () => false,
    )

/**
 * Opens this page in the installed app (Android: hands the link to the
 * system, which opens the app). Browsers only allow this from a tap.
 */
export const openInstalledApp = () => {
    if (!isAndroid()) return false
    const path = location.pathname + location.search
    location.href = `intent://${location.host}${path}#Intent;scheme=https;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;end`
    return true
}
