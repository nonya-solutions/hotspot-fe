import { ReactNode, useEffect, useState } from "react"
import { ArrowCounterClockwiseIcon, PauseIcon, PlayIcon } from "@phosphor-icons/react"

/**
 * A short animated walkthrough that plays like a video: each frame has a
 * caption (the narration) and a duration; the scene redraws per frame and
 * CSS transitions animate between them. Loops, with play/pause and replay.
 * With reduced motion it starts paused on the first frame.
 */

export interface Frame {
    ms: number
    caption: ReactNode
}

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches

interface ClipProps {
    frames: Frame[]
    /** Width / height of the scene. */
    aspect: number
    children: (frame: number) => ReactNode
    credit?: ReactNode
}

const Clip = ({ frames, aspect, children, credit }: ClipProps) => {
    const [f, setF] = useState(0)
    const [playing, setPlaying] = useState(() => !reducedMotion())
    const count = frames.length
    const ms = frames[f]?.ms ?? 1500

    useEffect(() => {
        if (!playing) return
        const last = f === count - 1
        // Hold the last frame a little longer before looping.
        const t = setTimeout(() => setF(last ? 0 : f + 1), ms + (last ? 1800 : 0))
        return () => clearTimeout(t)
    }, [f, playing, count, ms])

    return (
        <figure className="flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-text/10 bg-text/[0.04]">
            <div className="flex min-h-0 flex-1 items-center justify-center p-1.5 sm:p-4" style={{ containerType: "size" }}>
                <div
                    className="relative"
                    style={{ width: `min(100cqw, calc(100cqh * ${aspect}))`, aspectRatio: `${aspect}`, containerType: "inline-size" }}
                >
                    {children(f)}
                </div>
            </div>

            <div className="shrink-0 border-t border-text/10 bg-paper px-3 pb-2 pt-1.5 sm:pb-2.5 sm:pt-2">
                <p className="min-h-[2.25rem] text-[13px] font-medium leading-snug text-text/85 sm:min-h-[2.5rem] sm:text-sm" aria-live="polite">
                    {frames[f]?.caption}
                </p>
                <div className="mt-1.5 flex items-center gap-2.5">
                    <button
                        type="button"
                        onClick={() => setPlaying(p => !p)}
                        aria-label={playing ? "Pause" : "Play"}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-paper"
                    >
                        {playing ? <PauseIcon size={14} weight="fill" /> : <PlayIcon size={14} weight="fill" />}
                    </button>
                    <div className="flex flex-1 gap-1">
                        {frames.map((_, k) => (
                            <button
                                key={k}
                                type="button"
                                aria-label={`Part ${k + 1}`}
                                onClick={() => setF(k)}
                                className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-text/10"
                            >
                                {k < f && <span className="absolute inset-0 bg-primary" />}
                                {k === f && (
                                    <span
                                        key={`${f}-${playing}`}
                                        className="absolute inset-y-0 left-0 bg-primary"
                                        style={playing ? { animation: `clip-fill ${ms}ms linear forwards` } : { width: "100%", opacity: 0.6 }}
                                    />
                                )}
                            </button>
                        ))}
                    </div>
                    <button
                        type="button"
                        onClick={() => {
                            setF(0)
                            setPlaying(true)
                        }}
                        aria-label="Replay"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-text/80 hover:bg-text/[0.06]"
                    >
                        <ArrowCounterClockwiseIcon size={15} />
                    </button>
                </div>
                {credit && <figcaption className="mt-1 text-[10px] text-text/70">{credit}</figcaption>}
            </div>
        </figure>
    )
}

export default Clip
