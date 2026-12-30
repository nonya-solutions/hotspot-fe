/**
 * NonyFi service worker (built by vite-plugin-pwa, injectManifest).
 *
 * - Precaches the app shell so the installed app opens instantly.
 * - Takes over as soon as a new version is installed; open pages switch
 *   over at a calm moment (src/pwa/update.tsx).
 * - Shows push notifications (phones and computers) sent by the API for
 *   the same events as the bell, and opens the right page when tapped.
 */
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from "workbox-precaching"
import { NavigationRoute, registerRoute } from "workbox-routing"
import { clientsClaim } from "workbox-core"

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: Array<{ url: string; revision: string | null }> }

precacheAndRoute(self.__WB_MANIFEST)
cleanupOutdatedCaches()
registerRoute(new NavigationRoute(createHandlerBoundToURL("/index.html"), { denylist: [/^\/api\//] }))

// A new version takes over at once (and claims open tabs), so a normal
// refresh or reopen always gets it. Open pages decide when to switch what
// they show (src/pwa/update.tsx), so nobody loses a half-filled form.
self.addEventListener("install", () => { self.skipWaiting() })
self.addEventListener("message", event => {
    if (event.data?.type === "SKIP_WAITING") self.skipWaiting()
})
clientsClaim()

interface PushData {
    title?: string
    body?: string
    link?: string
    kind?: string
    tag?: string
}

self.addEventListener("push", event => {
    let data: PushData = {}
    try {
        data = event.data?.json() ?? {}
    } catch {
        data = { body: event.data?.text() }
    }
    const title = data.title || "NonyFi"
    event.waitUntil((async () => {
        // The open app already shows it in the bell and as a toast. A test
        // (console, Testing page) is always shown.
        const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true })
        if (data.kind !== "test" && windows.some(w => (w as WindowClient).focused)) return
        await self.registration.showNotification(title, {
            body: data.body || "",
            icon: "/icons/icon-192.png",
            badge: "/icons/favicon-64.png",
            // Repeating a tag replaces the old one silently; tests should alert each time.
            tag: data.kind === "test" ? undefined : data.tag || undefined,
            data: { link: data.link || "/app" },
        })
    })())
})

self.addEventListener("notificationclick", event => {
    event.notification.close()
    const link = (event.notification.data as { link?: string } | undefined)?.link || "/app"
    const url = new URL(link, self.location.origin).href
    event.waitUntil((async () => {
        const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true })
        for (const w of windows) {
            const client = w as WindowClient
            if (new URL(client.url).origin === self.location.origin) {
                await client.focus()
                try { await client.navigate(url) } catch { /* not controlled yet */ }
                return
            }
        }
        await self.clients.openWindow(url)
    })())
})
