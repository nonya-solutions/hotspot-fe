import { lazy, type ComponentType } from "react"

/**
 * A page or panel downloaded the first time it is shown, so opening NonyFi
 * on a slow connection fetches only the screen being looked at.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const lazyPage = <T extends ComponentType<any>>(load: () => Promise<{ default: T }>) => {
    let started: Promise<{ default: T }> | null = null
    const get = () => (started ??= load()
        // Undefined: the file is gone after an update and the page is about
        // to reload (pwa/update.tsx). Stay in the loading state until then.
        .then(m => m ?? new Promise<{ default: T }>(() => { /* reloading */ }))
        .catch(e => { started = null; throw e }))
    return Object.assign(lazy(get), {
        /** Starts the download early. */
        preload: () => { get().catch(() => { /* shown when the page opens */ }) },
    })
}

/** Starts downloading the page at the current address, from a map of its
 *  last path part ("" for the section's first page). */
export const preloadCurrent = (pages: Record<string, { preload: () => void }>) => {
    const part = window.location.pathname.split("/")[2] ?? ""
    pages[part]?.preload?.()
}
