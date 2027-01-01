/**
 * Moving this tab to another page load.
 *
 * The service worker answers page loads with its saved copy of the app, so
 * it opens at once. Just after a deploy that copy can name files the server
 * no longer has, and a plain reload would bring the same copy back. Asking
 * with this mark gets the page from the server instead (src/sw.ts). The
 * same name is used by the start-up check in index.html.
 */
const MARK = "nf-fresh"

// Arrived with the mark: take it out of the address.
if (typeof window !== "undefined") {
    const url = new URL(window.location.href)
    if (url.searchParams.has(MARK)) {
        url.searchParams.delete(MARK)
        window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash)
    }
}

/** Reloads this page from the server, not from the saved copy. */
export const reloadFresh = () => {
    const url = new URL(window.location.href)
    url.searchParams.set(MARK, String(Date.now()))
    window.location.replace(url.href)
}

let moving = false

/** This page is on its way out to another account's console: it must not
 *  reload itself or save its own sign-in over the new one. */
export const isMoving = () => moving

/** Leaves for another account's console. */
export const moveTo = (path: string) => {
    moving = true
    window.location.assign(path)
}

// Back button: the browser may bring this page back as it was, signed in as
// the account it left. Load it again with the current one.
if (typeof window !== "undefined") {
    window.addEventListener("pageshow", e => {
        if (e.persisted && moving) window.location.reload()
    })
}
