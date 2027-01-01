import { BASE_KEY, dropSession, endVisit, useAuthStore } from "../store/auth";
import { useRouterStore } from "../store/router";
import { notifyError } from "../utils/notify";
import { track } from "../net/inflight";
import { isOnline, probe, reportNetworkFailure, reportNetworkOk } from "../net/connectivity";
import { API_BASE_URL } from "./base";
import { askConfirm, ConfirmMethods } from "./confirm";

export { API_BASE_URL };

/**
 * The one HTTP client for the API.
 *
 *  - Every request has a hard timeout (AbortController) that covers the
 *    whole reply; a retried read gets longer, for slow links. It can be cancelled
 *    by the caller's signal, and is cancelled on sign-out (net/inflight).
 *  - Reads (GET) are retried on network errors, timeouts and 408/429/5xx
 *    with exponential backoff + jitter; writes only on 429 (the server
 *    didn't process them), so a payment is never sent twice.
 *    Retry-After is honoured.
 *  - Access tokens are short-lived: they're renewed in the background a
 *    few minutes before they lapse (keepSessionFresh), and a 401 triggers one silent refresh + retry. Concurrent
 *    callers share a single refresh.
 *  - Sensitive actions answer 428: the user is asked to confirm it's them
 *    (api/confirm.ts) and the request is repeated with that proof.
 *  - While offline, requests fail fast and quietly; the offline screen
 *    (components/OfflineScreen) tells the user instead of a toast storm.
 */

const REFRESH_TIMEOUT_MS = 15_000;
/** Per attempt; the last one repeats. */
const READ_TIMEOUTS_MS = [15_000, 30_000];
// A write is never repeated after a timeout, so it gets longer at once.
const WRITE_TIMEOUT_MS = 30_000;
const READ_RETRIES = 2;
// Dropped connections fail at once: one more try rides out a short drop.
const READ_DROP_RETRIES = 3;
const WRITE_RETRIES = 1;
const RETRYABLE_READ = new Set([408, 425, 429, 500, 502, 503, 504]);

export interface APIResponse<T> {
  msg: string;
  data: T;
  status: number;
  pagination: { limit: number; page: number; total: number };
}

export interface RequestOptions {
  /** Milliseconds before an attempt is aborted. Defaults to 15s then 30s for reads, 30s for writes. */
  timeoutMs?: number;
  /** The caller's own cancel signal (e.g. react-query, unmount). */
  signal?: AbortSignal;
  /** Don't toast errors for this request (the caller handles them). */
  silent?: boolean;
  /** Override how many times to retry. */
  retries?: number;
}

export class OfflineError extends Error {
  constructor() {
    super("You're offline. Check your connection.");
    this.name = "OfflineError";
  }
}

export class TimeoutError extends Error {
  constructor() {
    super("The server took too long to answer. Please try again.");
    this.name = "TimeoutError";
  }
}

const isAbort = (e: unknown) => e instanceof DOMException && e.name === "AbortError";

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => { clearTimeout(t); reject(new DOMException("Aborted", "AbortError")); }, { once: true });
  });

const backoff = (attempt: number, retryAfter?: string | null) => {
  const ra = retryAfter ? Number(retryAfter) : NaN;
  if (Number.isFinite(ra) && ra >= 0) return Math.min(ra * 1000, 10_000);
  return Math.min(500 * 2 ** attempt, 5_000) * (0.75 + Math.random() * 0.5);
};

const parseJson = (text: string): any => {
  try {
    return JSON.parse(text) ?? {};
  } catch {
    return {};
  }
};

// ---- Session refresh -----------------------------------------------------------

let refreshing: Promise<string | null> | null = null;

/**
 * Exchange the refresh cookie for a new access token. Shared by every
 * caller that needs one at the same moment. Resolves null when the
 * session is over (the user is signed out) or the network failed.
 */
export const refreshSession = (): Promise<string | null> => {
  // A visit to someone's console isn't renewed: the cookie is the super
  // admin's own. Leave; the page reloads, so callers just wait.
  if (useAuthStore.getState().home) {
    endVisit();
    return new Promise(() => { /* the page is going away */ });
  }
  if (!refreshing) {
    refreshing = (async () => {
      try {
        const shared = fromOtherTab();
        if (shared) return shared;
        const send = () => attempt(`${API_BASE_URL}/auth/refresh`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{}",
        }, REFRESH_TIMEOUT_MS);
        // If only the answer was lost, the server has already replaced the
        // cookie and accepts the old one for 30s more. Try again right
        // away: later, it would end the sign-in as a stolen cookie.
        const { res, text } = await send().catch(async e => {
          if (isAbort(e)) throw e;
          await sleep(1000);
          return send();
        });
        if (res.status === 401 || res.status === 403) {
          // The sign-in is over (expired, revoked, used elsewhere).
          // Straight to sign-in (dropSession), no error toast.
          dropSession();
          return null;
        }
        if (!res.ok) return null;
        const body = parseJson(text);
        const { token, expiresAt, user } = body?.data ?? {};
        if (!token) return null;
        useAuthStore.getState().setSession(token, expiresAt, user);
        return token as string;
      } catch (e) {
        if (!isAbort(e)) reportNetworkFailure();
        return null;
      } finally {
        // Let everyone awaiting this promise see it before the next one.
        setTimeout(() => { refreshing = null; }, 0);
      }
    })();
  }
  return refreshing;
};

/** Another open tab may have renewed already: use its token. */
const fromOtherTab = (): string | null => {
  try {
    const kept = JSON.parse(localStorage.getItem(BASE_KEY) ?? "null")?.state;
    const { token, user, expiresAt } = useAuthStore.getState();
    if (!kept?.token || kept.token === token || kept.home || kept.user?.ID !== user?.ID) return null;
    if (kept.expiresAt <= (expiresAt ?? 0) || kept.expiresAt - Date.now() < RENEW_AHEAD_MS) return null;
    useAuthStore.setState({ token: kept.token, expiresAt: kept.expiresAt });
    return kept.token;
  } catch {
    return null;
  }
};

/** Renewal starts this long before the token lapses (they last 15 minutes). */
const RENEW_AHEAD_MS = 3 * 60_000;
/** Below this it may lapse on the way to the server: wait for the new one. */
const TOO_CLOSE_MS = 30_000;

/**
 * Renews the access token in the background, before anything needs it, so
 * requests don't wait for it. Only while the app is in view; coming back to
 * it, or opening it, renews at once if due. Called once at startup.
 */
export const keepSessionFresh = () => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const check = () => {
    clearTimeout(timer);
    const { token, expiresAt, home } = useAuthStore.getState();
    if (!token || !expiresAt || home || document.visibilityState !== "visible") return;
    const wait = expiresAt - RENEW_AHEAD_MS - Date.now();
    if (wait > 0) { timer = setTimeout(check, wait); return; }
    // Renewed: the store changes and check runs again. Failed (no network):
    // requests renew for themselves; look again in a while.
    timer = setTimeout(check, 60_000);
    if (navigator.onLine) void refreshSession();
  };
  useAuthStore.subscribe((now, before) => { if (now.expiresAt !== before.expiresAt) check(); });
  document.addEventListener("visibilitychange", check);
  window.addEventListener("online", check);
  check();
};

/** A token that works for the request about to be sent. Close to its end it
 *  is renewed behind the request; the request waits only if it must. */
export const freshToken = async (): Promise<string | null> => {
  const { token, expiresAt, home } = useAuthStore.getState();
  if (!token) return null;
  const left = expiresAt ? expiresAt - Date.now() : Infinity;
  if (left < TOO_CLOSE_MS) return (await refreshSession()) ?? useAuthStore.getState().token;
  if (left < RENEW_AHEAD_MS && !home) void refreshSession();
  return token;
};

const headersFor = (token: string | null, json: boolean, confirm: string | null = null): HeadersInit => {
  const routerId = useRouterStore.getState().activeRouterId;
  return {
    ...(json ? { "Content-Type": "application/json" } : {}),
    // Scopes every request to the router selected in the header switcher.
    ...(routerId ? { "X-Router-ID": String(routerId) } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(confirm ? { "X-Confirm": confirm } : {}),
  };
};

// Auth endpoints answer 401 for wrong credentials: never "refresh" those.
const isAuthPath = (path: string) => /^auth\/(login|signup|google|refresh|logout|forgot|reset)/.test(path);

/**
 * One attempt with its own timeout, linked to the caller's signal. The
 * body is read here too: a connection that drops halfway is a failure,
 * not an empty answer.
 */
const attempt = async (url: string, init: RequestInit, timeoutMs: number, signal?: AbortSignal): Promise<{ res: Response; text: string }> => {
  const ctrl = new AbortController();
  const untrack = track(ctrl);
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; ctrl.abort(); }, timeoutMs);
  const onAbort = () => ctrl.abort();
  if (signal) {
    if (signal.aborted) ctrl.abort();
    else signal.addEventListener("abort", onAbort, { once: true });
  }
  try {
    const res = await fetch(url, { ...init, signal: ctrl.signal, credentials: "include" });
    const text = await res.text();
    reportNetworkOk();
    return { res, text };
  } catch (e) {
    if (timedOut) throw new TimeoutError();
    throw e;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
    untrack();
  }
};

// Lists and the dashboard are POSTs only to carry their filters: they change
// nothing, so after a dropped connection they can be repeated like a GET.
const isRead = (method: string, path: string) =>
  method === "GET" || (method === "POST" && /(^|\/)(list|dashboard)$/.test(path));

async function request<T>(method: string, path: string, body: unknown, options?: RequestOptions): Promise<APIResponse<T>> {
  const url = `${API_BASE_URL}/${path}`;
  const read = isRead(method, path);
  const maxRetries = options?.retries ?? (read ? READ_RETRIES : WRITE_RETRIES);
  const dropRetries = options?.retries ?? READ_DROP_RETRIES;
  const json = body !== undefined;
  let refreshed = false;
  let confirm: string | null = null;

  try {
    if (!isOnline() && !navigator.onLine) throw new OfflineError();

    for (let n = 0; ; n++) {
      const token = isAuthPath(path) ? useAuthStore.getState().token : await freshToken();
      const timeoutMs = options?.timeoutMs ?? (read ? READ_TIMEOUTS_MS[Math.min(Math.max(n, 0), READ_TIMEOUTS_MS.length - 1)] : WRITE_TIMEOUT_MS);
      let res: Response;
      let text: string;
      try {
        ({ res, text } = await attempt(url, { method, headers: headersFor(token, json, confirm), body: json ? JSON.stringify(body) : undefined }, timeoutMs, options?.signal));
      } catch (e) {
        if (isAbort(e)) throw e;
        // Network failure or timeout: a read may be retried; a write may
        // already have reached the server, so it is not.
        if (read && n < (e instanceof TimeoutError ? maxRetries : dropRetries)) {
          await sleep(backoff(n), options?.signal);
          continue;
        }
        reportNetworkFailure();
        throw e instanceof TypeError ? new Error("Can't reach NonyFi right now. Check your connection.") : e;
      }

      // Expired/revoked access token: renew once and try again.
      if (res.status === 401 && token && !refreshed && !isAuthPath(path)) {
        refreshed = true;
        const next = await refreshSession();
        if (next) { n--; continue; }
      }

      // Sensitive action: nothing has run yet. Ask who is there, once.
      if (res.status === 428 && !confirm) {
        const methods = parseJson(text).data as ConfirmMethods | undefined;
        confirm = methods ? await askConfirm(methods) : null;
        if (confirm) { n--; continue; }
        return { status: 428, msg: "Cancelled. Nothing was changed." } as APIResponse<T>;
      }

      const retryable = read ? RETRYABLE_READ.has(res.status) : res.status === 429;
      if (retryable && n < maxRetries) {
        await sleep(backoff(n, res.headers.get("Retry-After")), options?.signal);
        continue;
      }

      const out = { ...parseJson(text), status: res.status } as APIResponse<T>;
      if (res.status >= 400 && !options?.silent) {
        notifyError(out.msg || `Request failed (${res.status})`);
      }
      return out;
    }
  } catch (error) {
    // Cancelled by the caller or by sign-out: nothing to tell anyone.
    if (!isAbort(error) && !(error instanceof OfflineError) && !options?.silent) {
      const say = () => notifyError(error instanceof Error ? error.message : "Network error. Check your connection.");
      // Loading data is repeated once the connection is back, and
      // OfflineScreen says so if that takes long: only speak up when the
      // connection is fine. An action someone took always gets an answer.
      if (isRead(method, path)) void probe().then(ok => { if (ok) say(); });
      else say();
    }
    throw error;
  }
}

export const Get = <T>(path: string, options?: RequestOptions) => request<T>("GET", path, undefined, options);

export const Post = <T, U>(path: string, data: U, options?: RequestOptions) => request<T>("POST", path, data, options);

export const Put = <T, U>(path: string, data: U, options?: RequestOptions) => request<T>("PUT", path, data, options);

export const Patch = <T, U>(path: string, data: U, options?: RequestOptions) => request<T>("PATCH", path, data, options);

export const DeleteReq = <T>(path: string, options?: RequestOptions) => request<T>("DELETE", path, undefined, options);
