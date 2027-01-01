import { create } from "zustand"

/**
 * Light/dark theme. index.css keys everything off <html data-theme>, and
 * falls back to the system setting when the attribute is absent.
 * index.html applies the saved choice before first paint (no flash).
 */
export type Theme = "light" | "dark"

const KEY = "nonyfi.theme"

/** The theme on screen now: the saved choice, else the system's. */
export const currentTheme = (): Theme => {
    const attr = document.documentElement.getAttribute("data-theme")
    if (attr === "light" || attr === "dark") return attr
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
}

/** Phone status bar / app bars: the page's own background, not the brand colour. */
export const THEME_BAR = { light: "#f3f5f7", dark: "#111318" } as const

export const syncThemeBar = (t: Theme = currentTheme()) => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_BAR[t])
}

export const applyTheme = (t: Theme) => {
    document.documentElement.setAttribute("data-theme", t)
    syncThemeBar(t)
    try { localStorage.setItem(KEY, t) } catch { /* private mode: still applies for this visit */ }
    useTheme.setState({ theme: t })
}

/** Shared so the header toggle and the profile page stay in step. */
export const useTheme = create<{ theme: Theme; setTheme: (t: Theme) => void }>(() => ({
    theme: currentTheme(),
    setTheme: applyTheme,
}))

// No saved choice: follow the system as it switches between light and dark.
if (typeof window !== "undefined") {
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
        if (document.documentElement.getAttribute("data-theme")) return
        const t = currentTheme()
        syncThemeBar(t)
        useTheme.setState({ theme: t })
    })
}
