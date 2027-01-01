import { useSyncExternalStore } from "react"
import { API_BASE_URL } from "../api/base"

/**
 * Are we actually online? navigator.onLine only knows whether there is a
 * network interface - on a captive or dead WiFi it happily says "online".
 * So when a request fails at the network level we probe the API's
 * /health endpoint, in three steps:
 *   - "ok": drops of a few seconds are normal on mobile links. Requests
 *     retry by themselves and nothing is said;
 *   - "retrying": still nothing after a few tries: a small note on screen;
 *   - "offline": about 45 seconds of failed tries in a row. Only this
 *     covers the screen.
 * Any answer from the API goes straight back to "ok". While offline we
 * keep probing (with backoff) until it answers again.
 */
export type Connection = "ok" | "retrying" | "offline"

const PROBE_TIMEOUT_MS = 12_000
/** Pauses before each probe that must fail before we say "offline". */
const CONFIRM_DELAYS_MS = [0, 2000, 4000, 8000, 12_000, 18_000]
/** How many of them fail before the small note shows. */
const NOTE_AFTER = 3

let state: Connection = typeof navigator === "undefined" || navigator.onLine ? "ok" : "offline"
const subs = new Set<() => void>()
let probeTimer: ReturnType<typeof setTimeout> | null = null
let probing: Promise<boolean> | null = null
let confirming = false
/** Counts answers from the API, to notice one during a confirmation. */
let answers = 0
let backoff = 2000

const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms))

const set = (v: Connection) => {
  if (state === v) return
  state = v
  subs.forEach(f => f())
  if (v === "offline") {
    backoff = 2000
    scheduleProbe(backoff)
  }
}

/** Called whenever the API answered, whatever the status. */
export const reportNetworkOk = () => {
  answers++
  set("ok")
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
    if (state !== "offline" || (await probe())) return
    backoff = Math.min(backoff * 2, 30_000)
    scheduleProbe(backoff)
  }, ms)
}

/** Goes offline only if every probe fails and nothing else got through. */
const confirmOffline = async () => {
  if (state === "offline" || confirming) return
  confirming = true
  const before = answers
  try {
    for (const [i, ms] of CONFIRM_DELAYS_MS.entries()) {
      if (ms) await wait(ms)
      if (answers !== before || (await probe()) || answers !== before) return
      if (i + 1 === NOTE_AFTER) set("retrying")
    }
    set("offline")
  } finally {
    confirming = false
  }
}

/** Called by the API client when a request failed at the network level. */
export const reportNetworkFailure = () => { void confirmOffline() }

export const isOnline = () => state !== "offline"

if (typeof window !== "undefined") {
  // Opened with no network at all: start checking for its return.
  if (state === "offline") scheduleProbe(backoff)
  // Switching between WiFi and mobile data fires this for a moment too.
  window.addEventListener("offline", () => { void confirmOffline() })
  window.addEventListener("online", () => { void probe() })
  // Coming back to the tab is a good moment to re-check.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && state !== "ok") void probe()
  })
}

/** Re-renders when connectivity changes. */
export const useConnection = (): Connection =>
  useSyncExternalStore<Connection>(
    cb => { subs.add(cb); return () => subs.delete(cb) },
    () => state,
    () => "ok",
  )
