import { useEffect, useState } from "react"

/** Shown while waiting for approval, once the PIN prompt is late: how to
 *  bring it up. Mount it when the wait starts. */
const PromptHelp = ({ steps }: { steps?: string[] }) => {
    const [late, setLate] = useState(false)
    useEffect(() => {
        const t = setTimeout(() => setLate(true), 12_000)
        return () => clearTimeout(t)
    }, [])
    if (!late || !steps?.length) return null
    return (
        <div role="status" className="rounded-lg bg-text/[0.04] px-4 py-3 text-sm text-text/70 text-left">
            <p className="font-medium text-text">No PIN prompt yet?</p>
            <ol className="mt-1 list-decimal pl-5 flex flex-col gap-1">
                {steps.map(s => <li key={s}>{s}</li>)}
            </ol>
            <p className="mt-2 text-xs">Don't pay again while this one is waiting.</p>
        </div>
    )
}

export default PromptHelp
