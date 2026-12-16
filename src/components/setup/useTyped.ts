import { useEffect, useState } from "react"

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches

/** Reveals `text` a character at a time while `active` (instantly with reduced motion). */
export const useTyped = (text: string, active: boolean, ms = 900) => {
    const [n, setN] = useState(0)
    useEffect(() => {
        if (!active) {
            setN(0)
            return
        }
        if (reducedMotion()) {
            setN(text.length)
            return
        }
        setN(0)
        const step = Math.max(16, ms / Math.max(1, text.length))
        const t = setInterval(() => setN(k => (k >= text.length ? k : k + 1)), step)
        return () => clearInterval(t)
    }, [text, active, ms])
    return text.slice(0, n)
}
