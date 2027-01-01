/**
 * The app moved to a new address. A phone that installed it from an old one
 * keeps running that copy, and signs in to Google with the old address as
 * its redirect_uri. Once such a copy updates, send it to the new address.
 *
 * The old domain has to stay on the Netlify site (a domain alias with a
 * certificate, not a redirect: a service worker can't update through one),
 * or those phones never receive this.
 */
export const HOME = "https://wifi.thenonya.com"
const OLD_HOSTS = ["hotspot.bvrdesign.africa", "hotspotv1.netlify.app"]

/** True when this page is on an old address and is leaving it. */
export const leaving = typeof window !== "undefined" && OLD_HOSTS.includes(window.location.hostname)

if (leaving) {
    let gone = false
    const go = () => {
        if (gone) return
        gone = true
        // The hash carries Google's answer when a sign-in was under way.
        const { pathname, search, hash } = window.location
        window.location.replace(HOME + pathname + search + hash)
    }
    // Drop the old copy, so the next visit isn't answered from it.
    const worker = "serviceWorker" in navigator
    if (worker) navigator.serviceWorker.getRegistrations()
        .then(all => Promise.all(all.map(r => r.unregister())))
        .then(go, go)
    setTimeout(go, worker ? 1500 : 0)
}
