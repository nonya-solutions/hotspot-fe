import { create } from "zustand"

interface AppStoreI {
    lock: boolean
    setLock: (v: boolean) => void
}

export const useAppstore = create<AppStoreI>((set) => ({
    lock: true,
    setLock: (v) => { set({ lock: v }) }
}))
