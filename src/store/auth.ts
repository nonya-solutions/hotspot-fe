import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { User } from "../pages/admin/users";
import { useRouterStore } from "./router";

export const BASE_KEY = "jfjfvfnevnevbehbvjebcbahabbbbshjdbvhjdvbd";

export interface AuthStoreI {
  token: string | null;
  user: User | null;
  lock: boolean;
  setLock: (v: boolean) => void;
  setUser: (v: User) => void;
  setAuth: (token: string, user: User) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthStoreI>()(
  persist(
    (set) => ({
      token: null,
      lock: true,
      setLock: (v: boolean) => {
        set({ lock: v });
      },
      user: null,
      setAuth: (token, user) => set({ token, user }),
      logout: () => {
        localStorage.removeItem(BASE_KEY);
        useRouterStore.getState().setActiveRouterId(null);
        set({ token: null, user: null, lock: true });
      },
      setUser: (user) => set({ user }),
    }),
    {
      name: BASE_KEY,
      storage: createJSONStorage(() => localStorage),
    }
  )
);
