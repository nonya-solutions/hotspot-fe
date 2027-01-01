import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { User } from "../pages/admin/users";
import { useRouterStore } from "./router";
import { queryClient } from "../api/queryClient";
import { API_BASE_URL } from "../api/base";
import { abortAll } from "../net/inflight";
import { cancelConfirm } from "../api/confirm";
import { isMoving, moveTo } from "../pwa/fresh";

export const BASE_KEY = "jfjfvfnevnevbehbvjebcbahabbbbshjdbvhjdvbd";

export interface AuthStoreI {
  token: string | null;
  /** When the access token lapses (ms since epoch); renewed just before. */
  expiresAt: number | null;
  user: User | null;
  /** A super admin's own sign-in, kept while they visit someone's console
   *  (token and user are that person's meanwhile). */
  home: { token: string; expiresAt: number | null; user: User } | null;
  lock: boolean;
  setLock: (v: boolean) => void;
  setUser: (v: User) => void;
  /** A new sign-in (possibly another account): clears cached data. */
  setAuth: (token: string, user: User, expiresAtSec?: number) => void;
  /** Same sign-in, renewed access token (refresh / password change). */
  setSession: (token: string, expiresAtSec?: number, user?: User) => void;
  logout: () => void;
}

/**
 * When a token just received lapses, by this device's own clock. Counted
 * from now using the token's lifetime: phones with a wrong clock would
 * otherwise renew before every request, or only after a refused one.
 */
const lapseAt = (token: string, sec?: number) => {
  try {
    const { iat, exp } = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    if (exp > iat) return Date.now() + (exp - iat) * 1000;
  } catch { /* not readable: use what the server said */ }
  return sec ? sec * 1000 : Date.now() + 14 * 60_000;
};

export const useAuthStore = create<AuthStoreI>()(
  persist(
    (set) => ({
      token: null,
      expiresAt: null,
      home: null,
      lock: true,
      setLock: (v: boolean) => {
        set({ lock: v });
      },
      user: null,
      setAuth: (token, user, expiresAtSec) => {
        // Never carry cached data (e.g. the router gate's "no routers yet")
        // from a previous session or account into this one.
        abortAll();
        queryClient.clear();
        set({ token, user, expiresAt: lapseAt(token, expiresAtSec), home: null });
      },
      setSession: (token, expiresAtSec, user) => {
        set(s => ({ token, expiresAt: lapseAt(token, expiresAtSec), user: user ? { ...s.user, ...user } as User : s.user }));
      },
      logout: () => {
        // End this device's sign-in on the server too (revokes the refresh
        // cookie). keepalive lets it finish even as the page navigates.
        fetch(`${API_BASE_URL}/auth/logout`, {
          method: "POST",
          credentials: "include",
          keepalive: true,
          headers: { "Content-Type": "application/json" },
          body: "{}",
        }).catch(() => { /* offline: the cookie expires on its own */ });
        // Stop phone notifications for this account on this device (the
        // next person to sign in here subscribes it for themselves).
        const { home, token: current } = useAuthStore.getState();
        const token = home?.token ?? current;
        navigator.serviceWorker?.getRegistration()
          .then(r => r?.pushManager?.getSubscription())
          .then(sub => {
            if (!sub || !token) return;
            return fetch(`${API_BASE_URL}/push/unsubscribe`, {
              method: "POST",
              keepalive: true,
              headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
              body: JSON.stringify({ endpoint: sub.endpoint }),
            });
          })
          .catch(() => { /* offline: the server forgets it when a push bounces */ });
        abortAll();
        localStorage.removeItem(BASE_KEY);
        useRouterStore.getState().setActiveRouterId(null);
        queryClient.clear();
        set({ token: null, user: null, expiresAt: null, home: null, lock: true });
      },
      setUser: (user) => set({ user }),
    }),
    {
      name: BASE_KEY,
      storage: createJSONStorage(() => ({
        getItem: k => localStorage.getItem(k),
        // On the way to another account's console: a late token renewal
        // here must not replace the sign-in saved for it.
        setItem: (k, v) => { if (!isMoving()) localStorage.setItem(k, v); },
        removeItem: k => localStorage.removeItem(k),
      })),
    }
  )
);

/** Whether a super admin is in someone else's console. */
export const useVisiting = () => useAuthStore(s => s.home !== null);

// Both load the page afresh, so nothing of one account is left on the
// other's screens. The new sign-in is only saved, not shown here: this page
// would otherwise start opening the other console itself, in a race with
// the page load.
const switchTo = (next: Pick<AuthStoreI, "token" | "user" | "expiresAt" | "home">, path: string) => {
  abortAll();
  useRouterStore.getState().setActiveRouterId(null);
  localStorage.setItem(BASE_KEY, JSON.stringify({ state: { ...useAuthStore.getState(), ...next }, version: 0 }));
  moveTo(path);
};

/** Go into someone's console with the pass from POST /auth/visit/:id. */
export const startVisit = (token: string, user: User, expiresAtSec?: number) => {
  const now = useAuthStore.getState();
  if (!now.token || !now.user || now.home) return;
  switchTo({ token, user, expiresAt: lapseAt(token, expiresAtSec), home: { token: now.token, expiresAt: now.expiresAt, user: now.user } }, "/app");
};

/** Back to the super admin's own console. */
export const endVisit = () => {
  const { home } = useAuthStore.getState();
  if (!home) return;
  cancelConfirm();
  switchTo({ ...home, home: null }, "/super/tenants");
};

/**
 * Clear the local session without calling the server (it already said no)
 * and go to sign-in, coming back to this page afterwards.
 */
export const dropSession = () => {
  cancelConfirm();
  abortAll();
  useRouterStore.getState().setActiveRouterId(null);
  queryClient.clear();
  useAuthStore.setState({ token: null, user: null, expiresAt: null, home: null, lock: true });
  const here = window.location.pathname;
  if (!here.startsWith("/auth") && here !== "/" && !here.startsWith("/payment")) {
    sessionStorage.setItem("nf_next", here + window.location.search);
    window.location.replace("/auth/login");
  }
};
