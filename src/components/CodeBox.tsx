import { useState } from "react"
import { copyNow } from "./setup/routerProbe"
import { notifyError } from "../utils/notify"

/** A code shown one character per box, with a button that copies it. */
const CodeBox = ({ code, label, className = "bg-pale p-4" }: { code: string; label?: string; className?: string }) => {
    const [copied, setCopied] = useState(false)
    const long = code.length > 10

    const copy = () => {
        if (!copyNow(code)) return notifyError("Couldn't copy. Select the code instead.")
        setCopied(true)
        setTimeout(() => setCopied(false), 1500)
    }

    return (
        <div className={`rounded-xl flex flex-col items-start gap-3 ${className}`}>
            {label && <p className="text-sm text-text/60">{label}</p>}
            {/* No spaces between the boxes, so selecting them copies the plain code. */}
            <div aria-label={code} className={`flex flex-wrap font-mono font-semibold select-all ${long ? "gap-1 text-base" : "gap-1.5 text-2xl"}`}>
                {[...code].map((ch, i) => (
                    <span key={i} aria-hidden className={`flex items-center justify-center rounded-md bg-text/[0.08] ${long ? "h-8 min-w-6 px-1" : "h-11 min-w-9 px-2"}`}>{ch}</span>
                ))}
            </div>
            <button type="button" onClick={copy} className="h-10 px-5 rounded-full bg-primary text-white text-sm font-medium">
                {copied ? "Copied" : "Copy code"}
            </button>
        </div>
    )
}

export default CodeBox
