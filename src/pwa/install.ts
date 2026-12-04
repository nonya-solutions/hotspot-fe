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
