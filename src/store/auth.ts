import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { User } from "../pages/admin/users";
import { useRouterStore } from "./router";
import { queryClient } from "../api/queryClient";
import { API_BASE_URL } from "../api/base";
import { abortAll } from "../net/inflight";
import { cancelConfirm } from "../api/confirm";

export const BASE_KEY = "jfjfvfnevnevbehbvjebcbahabbbbshjdbvhjdvbd";

export interface AuthStoreI {
  token: string | null;
  /** When the access token lapses (ms since epoch); renewed just before. */
  expiresAt: number | null;
  user: User | null;
  lock: boolean;
  setLock: (v: boolean) => void;
  setUser: (v: User) => void;
  /** A new sign-in (possibly another account): clears cached data. */
  setAuth: (token: string, user: User, expiresAtSec?: number) => void;
  /** Same sign-in, renewed access token (refresh / password change). */
  setSession: (token: string, expiresAtSec?: number, user?: User) => void;
  logout: () => void;
}

const toMs = (sec?: number) => (sec ? sec * 1000 : Date.now() + 14 * 60_000);

export const useAuthStore = create<AuthStoreI>()(
  persist(
    (set) => ({
      token: null,
      expiresAt: null,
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
        set({ token, user, expiresAt: toMs(expiresAtSec) });
      },
      setSession: (token, expiresAtSec, user) => {
        set(s => ({ token, expiresAt: toMs(expiresAtSec), user: user ? { ...s.user, ...user } as User : s.user }));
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
        const token = useAuthStore.getState().token;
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
        set({ token: null, user: null, expiresAt: null, lock: true });
      },
      setUser: (user) => set({ user }),
    }),
    {
      name: BASE_KEY,
      storage: createJSONStorage(() => localStorage),
    }
  )
);

/**
 * Clear the local session without calling the server (it already said no)
 * and go to sign-in, coming back to this page afterwards.
 */
export const dropSession = () => {
  cancelConfirm();
  abortAll();
  useRouterStore.getState().setActiveRouterId(null);
  queryClient.clear();
  useAuthStore.setState({ token: null, user: null, expiresAt: null, lock: true });
  const here = window.location.pathname;
  if (!here.startsWith("/auth") && here !== "/" && !here.startsWith("/payment")) {
    sessionStorage.setItem("nf_next", here + window.location.search);
    window.location.replace("/auth/login");
  }
};
