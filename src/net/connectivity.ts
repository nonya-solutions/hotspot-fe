import { useSyncExternalStore } from "react"
import { API_BASE_URL } from "../api/base"

/**
 * Are we actually online? navigator.onLine only knows whether there is a
 * network interface - on a captive or dead WiFi it happily says "online".
 * So when a request fails at the network level we probe the API's
 * /health endpoint; offline is declared only if that fails too, and while
 * offline we keep probing (with backoff) until it answers again.
 */

let online = typeof navigator === "undefined" ? true : navigator.onLine
const subs = new Set<() => void>()
let probeTimer: ReturnType<typeof setTimeout> | null = null
let probing = false
let backoff = 2000

const set = (v: boolean) => {
  if (online === v) return
  online = v
  subs.forEach(f => f())
  if (!v) scheduleProbe(backoff)
}

/** One cheap request to see whether the API is reachable. */
export const probe = async (): Promise<boolean> => {
  if (probing) return online
  probing = true
  try {
    const ctrl = new AbortController()
    const t = setTimeout(() => ctrl.abort(), 5000)
    const res = await fetch(`${API_BASE_URL}/health?t=${Date.now()}`, { cache: "no-store", signal: ctrl.signal })
    clearTimeout(t)
    // Any HTTP answer (even 5xx) means the network works.
    const ok = res.status > 0
    if (ok) backoff = 2000
    set(ok)
    return ok
  } catch {
    set(false)
    return false
  } finally {
    probing = false
  }
}

function scheduleProbe(ms: number) {
  if (probeTimer) clearTimeout(probeTimer)
  probeTimer = setTimeout(async () => {
    probeTimer = null
    if (!(await probe())) {
      backoff = Math.min(backoff * 2, 30_000)
      scheduleProbe(backoff)
    }
  }, ms)
}

/** Called by the API client when a request failed at the network level. */
export const reportNetworkFailure = () => { void probe() }

export const isOnline = () => online

if (typeof window !== "undefined") {
  window.addEventListener("offline", () => set(false))
  window.addEventListener("online", () => { void probe() })
  // Coming back to the tab is a good moment to re-check.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && !online) void probe()
  })
}

/** Re-renders when connectivity changes. */
export const useOnline = () =>
  useSyncExternalStore(
    cb => { subs.add(cb); return () => subs.delete(cb) },
    () => online,
    () => true,
  )
