import { useId } from "react"

/**
 * NonyFi logo: the WiFi mark plus the name, drawn (not typed).
 * Lettering: heavy geometric capitals leaning forward (EA), with sharp
 * diagonal cuts on opposite corners and one fine slanted slice through
 * the whole word for a fight-poster, artistic edge (UFC). "NONY"
 * follows the text colour (light/dark safe), "FI" is brand teal, and the
 * i's dot is the amber signal source from the mark.
 * Mark artwork is also in public/icons/logo.svg.
 */

/** `mono` draws everything in white, for use on photos. */
export const LogoMark = ({ size = 32, className = "", mono = false }: { size?: number; className?: string; mono?: boolean }) => (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" className={`shrink-0 ${className}`} aria-hidden>
        <g transform="translate(0 -2.75)" strokeLinecap="round">
            <path d="M9.86 21.86a20 20 0 0 1 28.28 0" stroke={mono ? "#ffffff" : "#1e8c78"} strokeWidth="6" />
            <path d="M16.22 28.22a11 11 0 0 1 15.56 0" stroke={mono ? "#ffffff" : "#34c3a2"} strokeWidth="6" />
            <circle cx="24" cy="36" r="4.5" fill={mono ? "#ffffff" : "#f5b53f"} />
        </g>
    </svg>
)

/* Letterforms: 20-unit cap height, 5-unit bars, top-left and
   bottom-right corners cut on the diagonal. */
const N = (x: number) => `M${x} 3L${x + 3} 0H${x + 5}L${x + 13} 12.3V0H${x + 18}V17L${x + 15} 20H${x + 13}L${x + 5} 7.7V20H${x}Z`
const O = (x: number) =>
    `M${x + 6} 0H${x + 20}V14L${x + 14} 20H${x}V6Z` +
    `M${x + 7} 5H${x + 15}V13L${x + 13} 15H${x + 5}V7Z`
const Y = (x: number) => `M${x} 0H${x + 6}L${x + 10} 7L${x + 14} 0H${x + 20}L${x + 12.5} 12V17L${x + 9.5} 20H${x + 7.5}V12Z`
const F = (x: number) => `M${x + 3} 0H${x + 15}V5H${x + 5}V7.5H${x + 13.5}V12.5H${x + 5}V20H${x}V3Z`
const I = (x: number) => `M${x} 7.5H${x + 5}V17.5L${x + 2.5} 20H${x}Z`
const DOT = (x: number) => `M${x + 1.5} 0H${x + 5}V3.5L${x + 3.5} 5H${x}V1.5Z`

/** `mono` draws every letter (and the i's dot) in white, for use on photos. */
export const Wordmark = ({ height = 20, className = "", mono = false }: { height?: number; className?: string; mono?: boolean }) => {
    const id = useId()
    const cut = `${id}-cut`
    return (
        <svg
            height={height}
            width={(height * 116) / 22}
            viewBox="0 -1 116 22"
            xmlns="http://www.w3.org/2000/svg"
            className={`shrink-0 text-text ${className}`}
            aria-hidden
        >
            <defs>
                {/* one fine slanted slice through every letter */}
                <mask id={cut} maskUnits="userSpaceOnUse" x="-10" y="-5" width="140" height="30">
                    <rect x="-10" y="-5" width="140" height="30" fill="#fff" />
                    <path d="M-10 12.4L130 8.4V10.1L-10 14.1Z" fill="#000" />
                </mask>
            </defs>
            <g transform="translate(5 0) skewX(-14)" mask={`url(#${cut})`}>
                <path fill="currentColor" fillRule="evenodd" d={N(0) + O(20.5) + N(43) + Y(63.5)} />
                <path fill={mono ? "currentColor" : "#1e8c78"} d={F(86) + I(103.5)} />
                <path fill={mono ? "currentColor" : "#f5b53f"} d={DOT(103.5)} />
            </g>
        </svg>
    )
}

interface LogoProps {
    /** Height of the mark in px; the name scales with it. */
    size?: number
    /** Show the NonyFi name next to the mark. */
    wordmark?: boolean
    className?: string
}

const Logo = ({ size = 22, wordmark = true, className = "" }: LogoProps) => (
    <span className={`inline-flex items-center gap-2 select-none ${className}`} role="img" aria-label="NonyFi">
        <LogoMark size={size} />
        {wordmark && <Wordmark height={size * 0.56} />}
    </span>
)

export default Logo
