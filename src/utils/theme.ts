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

export const applyTheme = (t: Theme) => {
    document.documentElement.setAttribute("data-theme", t)
    try { localStorage.setItem(KEY, t) } catch { /* private mode: still applies for this visit */ }
    useTheme.setState({ theme: t })
}

/** Shared so the header toggle and the profile page stay in step. */
export const useTheme = create<{ theme: Theme; setTheme: (t: Theme) => void }>(() => ({
    theme: currentTheme(),
    setTheme: applyTheme,
}))
