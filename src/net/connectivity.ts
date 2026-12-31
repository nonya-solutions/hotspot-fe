import { useSyncExternalStore } from "react"
import { API_BASE_URL } from "../api/base"

/**
 * Are we actually online? navigator.onLine only knows whether there is a
 * network interface - on a captive or dead WiFi it happily says "online".
 * So when a request fails at the network level we probe the API's
 * /health endpoint. One lost request or a short drop is normal on mobile
 * links, so offline (which covers the whole screen) is declared only
 * after several failed probes in a row, and any answer from the API in
 * the meantime calls it off. While offline we keep probing (with backoff)
 * until it answers again.
 */

const PROBE_TIMEOUT_MS = 8000
/** Pauses before each probe that must fail before we say "offline". */
const CONFIRM_DELAYS_MS = [0, 2000, 4000]

let online = typeof navigator === "undefined" ? true : navigator.onLine
const subs = new Set<() => void>()
let probeTimer: ReturnType<typeof setTimeout> | null = null
let probing: Promise<boolean> | null = null
let confirming = false
/** Counts answers from the API, to notice one during a confirmation. */
let answers = 0
let backoff = 2000

const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms))

const set = (v: boolean) => {
  if (online === v) return
  online = v
  subs.forEach(f => f())
  if (!v) {
    backoff = 2000
    scheduleProbe(backoff)
  }
}

/** Called whenever the API answered, whatever the status. */
export const reportNetworkOk = () => {
  answers++
  set(true)
}

const ask = async (): Promise<boolean> => {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), PROBE_TIMEOUT_MS)
  try {
    // Any HTTP answer (even 5xx) means the network works.
    await fetch(`${API_BASE_URL}/health?t=${Date.now()}`, { cache: "no-store", signal: ctrl.signal })
    reportNetworkOk()
    return true
  } catch {
    return false
  } finally {
    clearTimeout(t)
  }
}

/** One cheap request to see whether the API is reachable. Success brings
 *  us back online; a failure alone never takes us offline. */
export const probe = (): Promise<boolean> => {
  probing ??= ask().finally(() => { probing = null })
  return probing
}

function scheduleProbe(ms: number) {
  if (probeTimer) clearTimeout(probeTimer)
  probeTimer = setTimeout(async () => {
    probeTimer = null
    if (online || (await probe())) return
    backoff = Math.min(backoff * 2, 30_000)
    scheduleProbe(backoff)
  }, ms)
}

/** Goes offline only if every probe fails and nothing else got through. */
const confirmOffline = async () => {
  if (!online || confirming) return
  confirming = true
  const before = answers
  try {
    for (const ms of CONFIRM_DELAYS_MS) {
      if (ms) await wait(ms)
      if (answers !== before || (await probe())) return
    }
    if (answers === before) set(false)
  } finally {
    confirming = false
  }
}

/** Called by the API client when a request failed at the network level. */
export const reportNetworkFailure = () => { void confirmOffline() }

export const isOnline = () => online

if (typeof window !== "undefined") {
  // Opened with no network at all: start checking for its return.
  if (!online) scheduleProbe(backoff)
  // Switching between WiFi and mobile data fires this for a moment too.
  window.addEventListener("offline", () => { void confirmOffline() })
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
