import { create } from "zustand"
import { createJSONStorage, persist } from "zustand/middleware"

/**
 * The router the operator is currently working on. It is sent to the API
 * as the X-Router-ID header on every request (see api/index.ts), so every
 * page's data - dashboard, vouchers, sales, analytics, remote access -
 * reflects this router. null means "let the backend pick" (the oldest
 * router), which only happens before the router list has loaded once.
 */
interface RouterStoreI {
    activeRouterId: number | null
    setActiveRouterId: (id: number | null) => void
}

export const useRouterStore = create<RouterStoreI>()(
    persist(
        (set) => ({
            activeRouterId: null,
            setActiveRouterId: (id) => set({ activeRouterId: id }),
        }),
        {
            name: "hsmgr-active-router",
            storage: createJSONStorage(() => localStorage),
        }
    )
)
