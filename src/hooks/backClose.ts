import { useEffect, useRef } from "react"

/**
 * The phone's back button / back swipe closes what is open (modal, sheet,
 * notifications panel) instead of leaving the page.
 *
 * Opening adds one history entry (same URL, so the router doesn't move);
 * Back pops it and closes the top-most open layer only. Closing any other
 * way (X, tapping outside, Save) removes that entry again, so Back never
 * has to be pressed twice.
 */

const KEY = "nonyfiLayer"
const stack: number[] = []
let seq = 0
// Our own history.back() calls, whose popstate must not close anything.
let selfPops = 0

const listeners = new Map<number, () => void>()

if (typeof window !== "undefined") {
    window.addEventListener("popstate", () => {
        if (selfPops > 0) {
            selfPops--
            return
        }
        const top = stack[stack.length - 1]
        if (top === undefined) return
        // Still on (or above) the top layer's entry: nothing to close.
        const at = (window.history.state as Record<string, unknown> | null)?.[KEY]
        if (typeof at === "number" && at >= top) return
        stack.pop()
        listeners.get(top)?.()
    })
}

export const useBackToClose = (open: boolean | undefined, onClose: (() => void) | undefined) => {
    const close = useRef(onClose)
    close.current = onClose

    useEffect(() => {
        if (!open || !close.current) return
        const id = ++seq
        stack.push(id)
        listeners.set(id, () => close.current?.())
        window.history.pushState({ ...(window.history.state ?? {}), [KEY]: id }, "")

        return () => {
            listeners.delete(id)
            const i = stack.indexOf(id)
            if (i === -1) return // already closed by Back
            stack.splice(i, 1)
            // Closed another way: take our entry back off, if it is still
            // the current one (a navigation may have replaced it).
            if ((window.history.state as Record<string, unknown> | null)?.[KEY] === id) {
                selfPops++
                window.history.back()
            }
        }
    }, [open])
}
