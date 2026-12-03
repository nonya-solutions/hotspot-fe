import { CalendarIcon, XIcon } from "@phosphor-icons/react"
import { Popover, PopoverButton, PopoverPanel } from "@headlessui/react"
import { useEffect, useState } from "react"
import { DayPicker, type DateRange } from "react-day-picker"
import "react-day-picker/style.css"

/**
 * Date-range picker: calendar from react-day-picker (keyboard support,
 * range selection, accessibility), popover positioning from Headless UI.
 * Themed through the --rdp-* variables in index.css.
 *
 * Values are ISO dates (YYYY-MM-DD) so callers stay unchanged.
 */
export interface Props {
    start: string
    setStart: (v: string) => void
    end: string
    onSubmit?: () => void
    setEnd: (v: string) => void
}

const toISO = (d: Date): string =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`

const fromISO = (s: string): Date | undefined => {
    if (!s) return undefined
    const [y, m, d] = s.split("-").map(Number)
    return y && m && d ? new Date(y, m - 1, d) : undefined
}

const fmt = (d?: Date) =>
    d ? d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "2-digit" }) : ""

const today = () => {
    const t = new Date()
    return new Date(t.getFullYear(), t.getMonth(), t.getDate())
}
const daysAgo = (n: number) => {
    const d = today()
    d.setDate(d.getDate() - n)
    return d
}

const PRESETS: { label: string; range: () => [Date, Date] }[] = [
    { label: "Today", range: () => [today(), today()] },
    { label: "Yesterday", range: () => [daysAgo(1), daysAgo(1)] },
    { label: "Last 7 days", range: () => [daysAgo(6), today()] },
    { label: "Last 30 days", range: () => [daysAgo(29), today()] },
    {
        label: "This month",
        range: () => {
            const t = today()
            return [new Date(t.getFullYear(), t.getMonth(), 1), new Date(t.getFullYear(), t.getMonth() + 1, 0)]
        },
    },
    {
        label: "Last month",
        range: () => {
            const t = today()
            return [new Date(t.getFullYear(), t.getMonth() - 1, 1), new Date(t.getFullYear(), t.getMonth(), 0)]
        },
    },
]

const useIsNarrow = () => {
    const query = "(max-width: 640px)"
    const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && window.matchMedia(query).matches)
    useEffect(() => {
        const mq = window.matchMedia(query)
        const on = () => setNarrow(mq.matches)
        mq.addEventListener("change", on)
        return () => mq.removeEventListener("change", on)
    }, [])
    return narrow
}

const DatePicker = (p: Props) => {
    const narrow = useIsNarrow()
    const from = fromISO(p.start)
    const to = fromISO(p.end)
    const selected: DateRange | undefined = from ? { from, to } : undefined

    const setRange = (r: DateRange | undefined) => {
        p.setStart(r?.from ? toISO(r.from) : "")
        p.setEnd(r?.to ? toISO(r.to) : "")
    }

    return (
        <Popover className="relative inline-block text-left w-full sm:w-auto">
            {({ close }) => (
                <>
                    <PopoverButton className="flex h-10 w-full sm:w-auto items-center justify-between gap-2 rounded-lg bg-field px-3.5 text-sm text-text outline-none transition hover:bg-text/[0.08] data-[open]:ring-2 data-[open]:ring-primary/30 data-[focus]:ring-2 data-[focus]:ring-primary/30">
                        <span className={p.start ? "text-text" : "text-text/50"}>
                            {p.start ? `${fmt(from)} ~ ${p.end ? fmt(to) : "?"}` : "Select date range"}
                        </span>
                        <span className="flex items-center gap-1.5">
                            {p.start && (
                                <span
                                    role="button"
                                    tabIndex={-1}
                                    aria-label="Clear dates"
                                    onClick={e => {
                                        e.stopPropagation()
                                        setRange(undefined)
                                    }}
                                    className="text-text/50 hover:text-text"
                                >
                                    <XIcon size={14} />
                                </span>
                            )}
                            <CalendarIcon size={16} />
                        </span>
                    </PopoverButton>

                    <PopoverPanel
                        anchor={{ to: "bottom end", gap: 6, padding: 8 }}
                        transition
                        className="z-[100] max-w-[calc(100vw-16px)] overflow-hidden rounded-xl bg-overlay shadow-lg transition duration-100 ease-out data-[closed]:opacity-0 data-[closed]:-translate-y-1"
                    >
                        <div className="flex flex-col sm:flex-row">
                            <div className="flex sm:flex-col gap-0.5 overflow-x-auto bg-pale/70 p-2 sm:w-32 shrink-0">
                                {PRESETS.map(r => (
                                    <button
                                        key={r.label}
                                        type="button"
                                        onClick={() => {
                                            const [s, e] = r.range()
                                            setRange({ from: s, to: e })
                                            close()
                                        }}
                                        className="whitespace-nowrap rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-text/75 transition hover:bg-paper hover:text-primary"
                                    >
                                        {r.label}
                                    </button>
                                ))}
                            </div>

                            <div className="p-3 pb-2">
                                <DayPicker
                                    mode="range"
                                    selected={selected}
                                    onSelect={setRange}
                                    numberOfMonths={narrow ? 1 : 2}
                                    defaultMonth={from ?? (narrow ? today() : daysAgo(30))}
                                    showOutsideDays={false}
                                    weekStartsOn={1}
                                />
                                <div className="mt-1 flex items-center justify-between gap-3 pt-1">
                                    <span className="whitespace-nowrap text-xs text-text/60">
                                        {p.start ? fmt(from) : "Start"} ~ {p.end ? fmt(to) : "End"}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            p.onSubmit?.()
                                            close()
                                        }}
                                        disabled={!p.start || !p.end}
                                        className="h-8 rounded-lg bg-primary px-4 text-xs font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:bg-pale disabled:text-text/40"
                                    >
                                        Apply
                                    </button>
                                </div>
                            </div>
                        </div>
                    </PopoverPanel>
                </>
            )}
        </Popover>
    )
}

export default DatePicker
