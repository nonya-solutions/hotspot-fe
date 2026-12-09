/**
 * NonyFi service worker (built by vite-plugin-pwa, injectManifest).
 *
 * - Precaches the app shell so the installed app opens instantly.
 * - Waits to take over until the page says so (SKIP_WAITING), so an
 *   update never reloads someone in the middle of a form; see
 *   src/pwa/update.ts.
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

self.addEventListener("message", event => {
    if (event.data?.type === "SKIP_WAITING") self.skipWaiting()
})

// Tabs opened before this worker existed reload themselves when a new
// version takes over, but never ask for it. Ask every open tab whether it
// handles updates (src/pwa/update.ts answers); if any does not, take
// over now, as the old worker did.
const answers = (client: Client) =>
    new Promise<boolean>(resolve => {
        const channel = new MessageChannel()
        const timer = setTimeout(() => resolve(false), 1500)
        channel.port1.onmessage = () => { clearTimeout(timer); resolve(true) }
        client.postMessage({ type: "UPDATE_AWARE?" }, [channel.port2])
    })

self.addEventListener("install", event => {
    event.waitUntil((async () => {
        const windows = await self.clients.matchAll({ type: "window" })
        if (windows.length === 0) return
        const aware = await Promise.all(windows.map(answers))
        if (aware.some(a => !a)) await self.skipWaiting()
    })())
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
        // The open app already shows it in the bell and as a toast.
        const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true })
        if (windows.some(w => (w as WindowClient).focused)) return
        await self.registration.showNotification(title, {
            body: data.body || "",
            icon: "/icons/icon-192.png",
            badge: "/icons/favicon-64.png",
            tag: data.tag || undefined,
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
