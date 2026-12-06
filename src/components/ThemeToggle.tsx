import { useState } from "react"
import { MoonIcon, SunIcon } from "@phosphor-icons/react"
import { applyTheme, currentTheme, Theme } from "../utils/theme"

/** Header button that switches between light and dark mode. */
const ThemeToggle = () => {
    const [theme, setTheme] = useState<Theme>(currentTheme)
    const next: Theme = theme === "dark" ? "light" : "dark"

    return (
        <button
            type="button"
            onClick={() => { applyTheme(next); setTheme(next) }}
            aria-label={`Switch to ${next} mode`}
            title={`Switch to ${next} mode`}
            className="h-9 w-9 flex items-center justify-center rounded-lg bg-pale text-text/70 transition hover:bg-text/10 hover:text-text"
        >
            {theme === "dark" ? <SunIcon size={18} /> : <MoonIcon size={18} />}
        </button>
    )
}

export default ThemeToggle
