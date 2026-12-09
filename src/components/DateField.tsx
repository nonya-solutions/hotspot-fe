import { CalendarIcon, XIcon } from "@phosphor-icons/react"
import { Popover, PopoverButton, PopoverPanel } from "@headlessui/react"
import { useState } from "react"
import { DayPicker } from "react-day-picker"
import "react-day-picker/style.css"
import Modal from "./Modal"
import { useIsNarrow } from "../hooks/narrow"

/**
 * One date (YYYY-MM-DD), in the app's own calendar - never the browser's.
 * Phones get it in a bottom sheet, wider screens as a popover. Picking a
 * day closes it.
 */
const toISO = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`

const fromISO = (s: string): Date | undefined => {
    const [y, m, d] = (s || "").split("-").map(Number)
    return y && m && d ? new Date(y, m - 1, d) : undefined
}

const DateField = ({
    value,
    onChange,
    placeholder = "Choose a date",
    disabled,
    className = "w-full sm:w-72",
}: {
    value: string
    onChange: (v: string) => void
    placeholder?: string
    disabled?: boolean
    className?: string
}) => {
    const narrow = useIsNarrow()
    const [open, setOpen] = useState(false)
    const selected = fromISO(value)

    const pick = (d: Date | undefined) => {
        if (d) onChange(toISO(d))
        setOpen(false)
    }

    const label = (
        <>
            <span className={`truncate ${selected ? "text-text" : "text-text/50"}`}>
                {selected ? selected.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "2-digit" }) : placeholder}
            </span>
            <span className="flex items-center gap-1.5 shrink-0 text-text/60">
                {selected && !disabled && (
                    <span
                        role="button"
                        tabIndex={-1}
                        aria-label="Clear date"
                        onClick={e => { e.preventDefault(); e.stopPropagation(); onChange(""); setOpen(false) }}
                        className="p-1 -m-1 hover:text-text"
                    >
                        <XIcon size={14} />
                    </span>
                )}
                <CalendarIcon size={16} />
            </span>
        </>
    )
    const fieldClass = `flex h-11 min-w-0 cursor-pointer items-center justify-between gap-2 rounded-lg bg-field px-3 text-sm outline-none transition hover:bg-text/[0.08] focus-visible:ring-2 focus-visible:ring-primary/30 disabled:opacity-50 disabled:cursor-not-allowed ${open ? "ring-2 ring-primary/30" : ""} ${className}`

    const calendar = (
        <DayPicker
            mode="single"
            selected={selected}
            onSelect={pick}
            defaultMonth={selected ?? new Date()}
            captionLayout="dropdown"
            startMonth={new Date(2000, 0)}
            endMonth={new Date(new Date().getFullYear() + 10, 11)}
            showOutsideDays={false}
            weekStartsOn={1}
            className={narrow ? "rdp-sheet" : undefined}
        />
    )

    if (narrow) {
        return (
            <>
                <button type="button" disabled={disabled} onClick={() => setOpen(true)} className={fieldClass}>
                    {label}
                </button>
                <Modal open={open} onClose={() => setOpen(false)} position="bottom">
                    <div className="flex flex-col gap-4 pb-1">
                        <p className="font-semibold">{placeholder}</p>
                        <div className="flex justify-center">{calendar}</div>
                        <button type="button" onClick={() => setOpen(false)} className="h-11 w-full rounded-lg bg-text/[0.06] text-sm font-medium text-text/70">
                            Cancel
                        </button>
                    </div>
                </Modal>
            </>
        )
    }

    // Wider screens: Headless UI opens/closes it (outside click, Escape).
    return (
        <Popover className="relative inline-block">
            <PopoverButton as="button" type="button" disabled={disabled} className={`${fieldClass} data-[open]:ring-2 data-[open]:ring-primary/30`}>
                {label}
            </PopoverButton>
            <PopoverPanel
                anchor={{ to: "bottom start", gap: 6, padding: 8 }}
                className="z-[100] rounded-xl bg-overlay p-3 shadow-lg ring-1 ring-text/[0.06]"
            >
                {({ close }) => (
                    <DayPicker
                        mode="single"
                        selected={selected}
                        onSelect={d => { if (d) onChange(toISO(d)); close() }}
                        defaultMonth={selected ?? new Date()}
                        captionLayout="dropdown"
                        startMonth={new Date(2000, 0)}
                        endMonth={new Date(new Date().getFullYear() + 10, 11)}
                        showOutsideDays={false}
                        weekStartsOn={1}
                    />
                )}
            </PopoverPanel>
        </Popover>
    )
}

export default DateField
