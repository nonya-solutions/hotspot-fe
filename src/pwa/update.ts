/**
 * Keeps open tabs (and the installed app) on the latest dashboard.
 *
 * The service worker installs a new version in the background and takes
 * over at once (skipWaiting + clientsClaim), but a page that is already
 * open keeps running the old JavaScript until it reloads. So:
 *   - when a new worker takes control of this page, reload once;
 *   - look for a new version every 15 minutes and whenever the tab
 *     comes back to the foreground, instead of only on a fresh visit.
 */
if ("serviceWorker" in navigator) {
    // No controller yet = first install: nothing old to replace.
    const hadController = Boolean(navigator.serviceWorker.controller)
    let reloaded = false
    navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (!hadController || reloaded) return
        reloaded = true
        window.location.reload()
    })

    const check = () => {
        navigator.serviceWorker.getRegistration().then(r => r?.update()).catch(() => { /* offline */ })
    }
    setInterval(check, 15 * 60_000)
    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") check()
    })
}
