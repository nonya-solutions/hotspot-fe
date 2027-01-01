import { create } from "zustand"
import { createJSONStorage, persist } from "zustand/middleware"
import { lite } from "../utils/device"

/**
 * Per-device interface preferences. Kept in the browser: they're about
 * how this screen behaves, not account data.
 */
interface UiPrefs {
    /** App-like motion: page transitions, reveals, hover lifts. */
    animations: boolean
    setAnimations: (v: boolean) => void
}

export const useUiPrefs = create<UiPrefs>()(
    persist(
        set => ({
            // Off to begin with where they would stutter.
            animations: !lite,
            setAnimations: animations => set({ animations }),
        }),
        { name: "nonyfi-ui", storage: createJSONStorage(() => localStorage) },
    ),
)
