import { useEffect, useState } from "react"
import { useIsFetching } from "@tanstack/react-query"
import { ArrowClockwiseIcon } from "@phosphor-icons/react"

/** Says so when the figures on screen are saved ones and the fresh ones are
 *  taking a while. Nothing on a fast connection. */
const UpdatingNote = () => {
    const old = useIsFetching({
        predicate: q => q.isActive() && (q.state.data !== undefined
            ? Date.now() - q.state.dataUpdatedAt > 60_000
            : q.observers.some(o => o.getCurrentResult().isPlaceholderData)),
    }) > 0
    const [show, setShow] = useState(false)
    useEffect(() => {
        if (!old) { setShow(false); return }
        const t = setTimeout(() => setShow(true), 1200)
        return () => clearTimeout(t)
    }, [old])

    if (!show) return null
    return (
        <p role="status" className="pointer-events-none fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-[90] mx-auto flex w-max items-center gap-2 rounded-lg bg-overlay px-3.5 py-2 text-xs text-text/70 shadow-md">
            <ArrowClockwiseIcon size={14} className="animate-spin" /> Showing saved figures. Updating…
        </p>
    )
}

export default UpdatingNote
