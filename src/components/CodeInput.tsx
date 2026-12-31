import { useState } from "react"

/**
 * Digits typed into boxes. One real input covers them all, so pasting and
 * the phone's "code from Messages" suggestion fill every box at once.
 */
const CodeInput = ({ label, value, onChange, length = 6, autoFocus }: {
    label: string
    value: string
    onChange: (v: string) => void
    length?: number
    autoFocus?: boolean
}) => {
    const [focused, setFocused] = useState(false)
    const at = Math.min(value.length, length - 1)
    return (
        <div className="relative">
            <div aria-hidden className="flex gap-2">
                {Array.from({ length }, (_, i) => (
                    <span
                        key={i}
                        className={`flex h-14 min-w-0 flex-1 items-center justify-center rounded-lg bg-field font-mono text-2xl font-semibold ${focused && i === at ? "ring-2 ring-primary/40" : ""}`}
                    >
                        {value[i] ?? ""}
                    </span>
                ))}
            </div>
            <input
                aria-label={label}
                value={value}
                onChange={e => onChange(e.target.value.replace(/\D/g, "").slice(0, length))}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus={autoFocus}
                // Invisible, but at 16px so iPhones don't zoom in on it.
                className="absolute inset-0 h-full w-full cursor-text text-base opacity-0"
            />
        </div>
    )
}

export default CodeInput
