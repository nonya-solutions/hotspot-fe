import { CalendarIcon, XIcon } from "@phosphor-icons/react"
import { Popover, PopoverButton, PopoverPanel } from "@headlessui/react"
import { useEffect, useState } from "react"
import { DayPicker, type DateRange } from "react-day-picker"
import "react-day-picker/style.css"
import Modal from "./Modal"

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

/**
 * Picks are a draft until Apply: only Apply writes the range to the page
 * (one fetch, not one per click) and closes the picker. Clicking outside,
 * Escape and presets leave it open; Cancel discards the draft.
 *
 * Phones get the picker in a bottom sheet (full width, scrolls, never
 * runs off screen); wider screens get it as a popover under the field.
 */
const DatePicker = (p: Props) => {
    const narrow = useIsNarrow()
    const [open, setOpen] = useState(false)
    const [draft, setDraft] = useState<DateRange | undefined>(undefined)

    const from = fromISO(p.start)
    const to = fromISO(p.end)

    const show = () => {
        setDraft(from ? { from, to } : undefined)
        setOpen(true)
    }

    const commit = (r: DateRange | undefined) => {
        p.setStart(r?.from ? toISO(r.from) : "")
        p.setEnd(r?.to ? toISO(r.to) : "")
    }

    const apply = () => {
        commit(draft)
        p.onSubmit?.()
        setOpen(false)
    }

    const field = (
        <>
            <span className={`truncate ${p.start ? "text-text" : "text-text/50"}`}>
                {p.start ? `${fmt(from)} – ${p.end ? fmt(to) : "?"}` : "Select date range"}
            </span>
            <span className="flex items-center gap-1.5 shrink-0">
                {p.start && !open && (
                    <span
                        role="button"
                        tabIndex={-1}
                        aria-label="Clear dates"
                        onClick={e => {
                            e.stopPropagation()
                            commit(undefined)
                            p.onSubmit?.()
                        }}
                        className="text-text/50 hover:text-text p-1 -m-1"
                    >
                        <XIcon size={14} />
                    </span>
                )}
                <CalendarIcon size={16} />
            </span>
        </>
    )
    const fieldClass = "flex h-10 w-full sm:w-auto min-w-0 cursor-pointer items-center justify-between gap-2 rounded-lg bg-field px-3.5 text-sm text-text outline-none transition hover:bg-text/[0.08] data-[open]:ring-2 data-[open]:ring-primary/30 focus-visible:ring-2 focus-visible:ring-primary/30"

    const presets = (sheet: boolean) => (
        <div className={sheet ? "flex flex-wrap gap-2" : "flex sm:flex-col gap-0.5 overflow-x-auto bg-pale/70 p-2 sm:w-32 shrink-0"}>
            {PRESETS.map(r => {
                const [s, e] = r.range()
                const active = draft?.from && draft.to && toISO(draft.from) === toISO(s) && toISO(draft.to) === toISO(e)
                return (
                    <button
                        key={r.label}
                        type="button"
                        onClick={() => setDraft({ from: s, to: e })}
                        className={sheet
                            ? `h-9 rounded-full px-3.5 text-xs font-medium transition ${active ? "bg-primary text-white" : "bg-text/[0.06] text-text/75 active:bg-text/10"}`
                            : `whitespace-nowrap rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition ${active ? "bg-paper text-primary" : "text-text/75 hover:bg-paper hover:text-primary"}`}
                    >
                        {r.label}
                    </button>
                )
            })}
        </div>
    )

    const calendar = (
        <DayPicker
            mode="range"
            selected={draft}
            onSelect={setDraft}
            numberOfMonths={narrow ? 1 : 2}
            defaultMonth={draft?.from ?? (narrow ? today() : daysAgo(30))}
            showOutsideDays={false}
            weekStartsOn={1}
            className={narrow ? "rdp-sheet" : undefined}
        />
    )

    const buttons = (sheet: boolean) => (
        <div className={`flex items-center gap-2 ${sheet ? "w-full" : ""}`}>
            <button
                type="button"
                onClick={() => setOpen(false)}
                className={`${sheet ? "h-11 flex-1 bg-text/[0.06] text-sm" : "h-8 text-xs"} rounded-lg px-3 font-medium text-text/70 transition hover:bg-text/[0.08] hover:text-text`}
            >
                Cancel
            </button>
            <button
                type="button"
                onClick={apply}
                disabled={!draft?.from || !draft?.to}
                className={`${sheet ? "h-11 flex-1 text-sm" : "h-8 text-xs"} rounded-lg bg-primary px-4 font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:bg-pale disabled:text-text/40`}
            >
                Apply
            </button>
        </div>
    )

    const summary = (
        <span className="whitespace-nowrap text-xs text-text/60">
            {draft?.from ? fmt(draft.from) : "Start"} – {draft?.to ? fmt(draft.to) : "End"}
        </span>
    )

    if (narrow) {
        return (
            <div className="w-full">
                <button type="button" onClick={show} data-open={open ? "" : undefined} className={fieldClass}>
                    {field}
                </button>
                <Modal open={open} onClose={() => setOpen(false)} position="bottom">
                    <div className="flex flex-col gap-4 pb-1">
                        <div className="flex items-center justify-between gap-3">
                            <p className="font-semibold">Choose dates</p>
                            {summary}
                        </div>
                        {presets(true)}
                        <div className="flex justify-center">{calendar}</div>
                        {buttons(true)}
                    </div>
                </Modal>
            </div>
        )
    }

    return (
        <Popover className="relative inline-block text-left w-full sm:w-auto">
            <PopoverButton
                as="div"
                role="button"
                tabIndex={0}
                aria-expanded={open}
                onClick={() => (open ? setOpen(false) : show())}
                onKeyDown={(e: React.KeyboardEvent) => {
                    if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault()
                        if (open) setOpen(false)
                        else show()
                    }
                }}
                data-open={open ? "" : undefined}
                className={fieldClass}
            >
                {field}
            </PopoverButton>

            {/* static: shown only while `open`, so Headless UI's own
                outside-click / Escape closing has no effect. */}
            {open && (
                <PopoverPanel
                    static
                    anchor={{ to: "bottom end", gap: 6, padding: 8 }}
                    className="z-[100] max-w-[calc(100vw-16px)] overflow-hidden rounded-xl bg-overlay shadow-lg"
                >
                    <div className="flex flex-row">
                        {presets(false)}
                        <div className="p-3 pb-2">
                            {calendar}
                            <div className="mt-1 flex items-center justify-between gap-3 pt-1">
                                {summary}
                                {buttons(false)}
                            </div>
                        </div>
                    </div>
                </PopoverPanel>
            )}
        </Popover>
    )
}

export default DatePicker
