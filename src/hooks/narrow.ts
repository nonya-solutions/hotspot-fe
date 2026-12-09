import { useEffect, useState } from "react"

const QUERY = "(max-width: 640px)"

/** True on phone-sized screens, where pickers and panels open as sheets. */
export const useIsNarrow = () => {
    const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && window.matchMedia(QUERY).matches)
    useEffect(() => {
        const mq = window.matchMedia(QUERY)
        const on = () => setNarrow(mq.matches)
        mq.addEventListener("change", on)
        return () => mq.removeEventListener("change", on)
    }, [])
    return narrow
}
