import { CalendarIcon } from "@phosphor-icons/react"
import { useEffect, useRef, useState } from "react"

export interface Props {
    start: string
    setStart: (v: string) => void
    end: string
    onSubmit?: () => void
    setEnd: (v: string) => void
}

// ---------- date helpers ----------

const toISO = (d: Date): string => {
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, "0")
    const day = String(d.getDate()).padStart(2, "0")
    return `${y}-${m}-${day}`
}

const fromISO = (s: string): Date | null => {
    if (!s) return null
    const [y, m, d] = s.split("-").map(Number)
    if (!y || !m || !d) return null
    return new Date(y, m - 1, d)
}

const isSameDay = (a: Date | null, b: Date | null): boolean => {
    if (!a || !b) return false
    return (
        a.getFullYear() === b.getFullYear() &&
        a.getMonth() === b.getMonth() &&
        a.getDate() === b.getDate()
    )
}

const isAfter = (a: Date, b: Date): boolean => a.getTime() > b.getTime()

const isWithinRange = (d: Date, start: Date | null, end: Date | null): boolean => {
    if (!start || !end) return false
    const t = d.getTime()
    return t >= start.getTime() && t <= end.getTime()
}

const addMonths = (d: Date, n: number): Date => {
    const copy = new Date(d)
    copy.setDate(1)
    copy.setMonth(copy.getMonth() + n)
    return copy
}

const startOfMonth = (d: Date): Date => new Date(d.getFullYear(), d.getMonth(), 1)

const getMonthGrid = (monthDate: Date): (Date | null)[][] => {
    const first = startOfMonth(monthDate)
    const firstWeekday = first.getDay()
    const daysInMonth = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0).getDate()

    const cells: (Date | null)[] = []
    for (let i = 0; i < firstWeekday; i++) cells.push(null)
    for (let day = 1; day <= daysInMonth; day++) {
        cells.push(new Date(monthDate.getFullYear(), monthDate.getMonth(), day))
    }
    while (cells.length % 7 !== 0) cells.push(null)

    const weeks: (Date | null)[][] = []
    for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
    return weeks
}

const formatLabel = (d: Date | null): string => {
    if (!d) return ""
    return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "2-digit" })
}

const MONTH_LABEL = (d: Date): string =>
    d.toLocaleDateString(undefined, { year: "numeric", month: "long" })

const WEEKDAY_LABELS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"]

// ---------- predefined ranges ----------

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())

interface PredefinedRange {
    label: string
    getRange: () => [Date, Date]
}

const PREDEFINED_RANGES: PredefinedRange[] = [
    {
        label: "Today",
        getRange: () => {
            const t = startOfDay(new Date())
            return [t, t]
        },
    },
    {
        label: "Yesterday",
        getRange: () => {
            const t = startOfDay(new Date())
            const y = new Date(t)
            y.setDate(y.getDate() - 1)
            return [y, y]
        },
    },
    {
        label: "Last 7 days",
        getRange: () => {
            const t = startOfDay(new Date())
            const s = new Date(t)
            s.setDate(s.getDate() - 6)
            return [s, t]
        },
    },
    {
        label: "Last 30 days",
        getRange: () => {
            const t = startOfDay(new Date())
            const s = new Date(t)
            s.setDate(s.getDate() - 29)
            return [s, t]
        },
    },
    {
        label: "This month",
        getRange: () => {
            const t = startOfDay(new Date())
            const s = new Date(t.getFullYear(), t.getMonth(), 1)
            const e = new Date(t.getFullYear(), t.getMonth() + 1, 0)
            return [s, e]
        },
    },
    {
        label: "Last month",
        getRange: () => {
            const t = startOfDay(new Date())
            const s = new Date(t.getFullYear(), t.getMonth() - 1, 1)
            const e = new Date(t.getFullYear(), t.getMonth(), 0)
            return [s, e]
        },
    },
]

const rangeToISO = (range: [Date, Date]): [string, string] => [toISO(range[0]), toISO(range[1])]

// ---------- Calendar subcomponent ----------

interface CalendarProps {
    monthDate: Date
    start: Date | null
    end: Date | null
    hoverDate: Date | null
    onSelectDay: (d: Date) => void
    onHoverDay: (d: Date | null) => void
    onPrevMonth: () => void
    onNextMonth: () => void
    showPrevNav?: boolean
    showNextNav?: boolean
}

const Calendar = (p: CalendarProps) => {
    const weeks = getMonthGrid(p.monthDate)
    const previewEnd = p.end ?? p.hoverDate
    const previewingRange = !!p.start && !p.end && !!p.hoverDate

    return (
        <div className="w-64 shrink-0 select-none">
            <div className="flex items-center justify-between px-2 py-1">
                <button
                    type="button"
                    aria-label="Previous month"
                    onClick={p.onPrevMonth}
                    className={`h-7 w-7 rounded-md text-sm text-text/60 hover:bg-pale hover:text-text ${p.showPrevNav === false ? "invisible" : ""
                        }`}
                >
                    ‹
                </button>
                <span className="whitespace-nowrap text-sm font-medium text-text">
                    {MONTH_LABEL(p.monthDate)}
                </span>
                <button
                    type="button"
                    aria-label="Next month"
                    onClick={p.onNextMonth}
                    className={`h-7 w-7 rounded-md text-sm text-text/60 hover:bg-pale hover:text-text ${p.showNextNav === false ? "invisible" : ""
                        }`}
                >
                    ›
                </button>
            </div>

            <div className="grid grid-cols-7 gap-y-1 px-2 pt-1">
                {WEEKDAY_LABELS.map((wd) => (
                    <div
                        key={wd}
                        className="flex h-7 items-center justify-center text-xs font-medium text-text/50"
                    >
                        {wd}
                    </div>
                ))}

                {weeks.map((week, wi) =>
                    week.map((day, di) => {
                        if (!day) {
                            return <div key={`${wi}-${di}`} className="h-8 w-8" />
                        }

                        const isStart = isSameDay(day, p.start)
                        const isEnd = isSameDay(day, previewEnd)
                        const inRange = previewingRange
                            ? isWithinRange(day, p.start, p.hoverDate) ||
                            isWithinRange(day, p.hoverDate, p.start)
                            : isWithinRange(day, p.start, p.end)
                        const isToday = isSameDay(day, new Date())
                        const isEdge = isStart || isEnd

                        return (
                            <div
                                key={`${wi}-${di}`}
                                className={`relative h-8 w-8 text-center text-sm ${inRange && !isEdge ? "bg-pale" : ""
                                    } ${isStart && !isEnd ? "rounded-l-full bg-pale" : ""} ${isEnd && !isStart ? "rounded-r-full bg-pale" : ""
                                    }`}
                            >
                                <button
                                    type="button"
                                    onClick={() => p.onSelectDay(day)}
                                    onMouseEnter={() => p.onHoverDay(day)}
                                    onMouseLeave={() => p.onHoverDay(null)}
                                    className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors
                                        ${isEdge
                                            ? "bg-primary text-paper"
                                            : "text-text hover:bg-pale"
                                        }
                                        ${isToday && !isEdge ? "font-semibold text-primary" : ""}
                                    `}
                                >
                                    {day.getDate()}
                                </button>
                            </div>
                        )
                    })
                )}
            </div>
        </div>
    )
}

// ---------- DatePicker ----------

const PANEL_WIDTH_PX = 760 // approx rendered width of the shortcuts + two-month panel

const DatePicker = (p: Props) => {
    const [open, setOpen] = useState(false)
    const [hoverDate, setHoverDate] = useState<Date | null>(null)
    const [leftMonth, setLeftMonth] = useState<Date>(() => fromISO(p.start) ?? new Date())
    const [align, setAlign] = useState<"left" | "right">("left")
    const containerRef = useRef<HTMLDivElement>(null)
    const panelRef = useRef<HTMLDivElement>(null)

    const startDate = fromISO(p.start)
    const endDate = fromISO(p.end)
    const rightMonth = addMonths(leftMonth, 1)

    useEffect(() => {
        if (!open) return
        const handler = (e: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
                setOpen(false)
                setHoverDate(null)
            }
        }
        document.addEventListener("mousedown", handler)
        return () => document.removeEventListener("mousedown", handler)
    }, [open])

    // Decide which side the panel should hang from so it never overflows
    // the viewport, and re-check whenever the panel opens or the window resizes.
    useEffect(() => {
        if (!open) return
        const reposition = () => {
            const rect = containerRef.current?.getBoundingClientRect()
            if (!rect) return
            const panelWidth = panelRef.current?.offsetWidth || PANEL_WIDTH_PX
            const spaceOnRight = window.innerWidth - rect.left
            setAlign(spaceOnRight < panelWidth ? "right" : "left")
        }
        // Run once for the initial estimate, then again after the panel has
        // painted so we measure its real width instead of the fallback.
        reposition()
        const raf = requestAnimationFrame(reposition)
        window.addEventListener("resize", reposition)
        return () => {
            cancelAnimationFrame(raf)
            window.removeEventListener("resize", reposition)
        }
    }, [open])

    const commitDay = (day: Date) => {
        if (!startDate || (startDate && endDate)) {
            p.setStart(toISO(day))
            p.setEnd("")
            return
        }
        if (isAfter(startDate, day)) {
            p.setEnd(toISO(startDate))
            p.setStart(toISO(day))
        } else {
            p.setEnd(toISO(day))
        }
    }

    const applyPredefined = (getRange: () => [Date, Date]) => {
        const [s, e] = rangeToISO(getRange())
        p.setStart(s)
        p.setEnd(e)
        setOpen(false)
    }

    const clear = () => {
        p.setStart("")
        p.setEnd("")
    }

    return (
        <div ref={containerRef} className="relative inline-block text-left">
            <button
                type="button"
                onClick={() => setOpen((o) => !o)}
                className="flex min-w-[260px] items-center justify-between gap-2 rounded-md border border-text/10 bg-paper px-3 py-2 text-sm text-text  hover:border-text/40 focus:outline-none 0"
            >
                <span className={p.start ? "text-text" : "text-text/50"}>
                    {p.start
                        ? `${formatLabel(startDate)} ~ ${p.end ? formatLabel(endDate) : "?"}`
                        : "Select date range"}
                </span>
                <span className="flex items-center gap-1">
                    {p.start && (
                        <span
                            role="button"
                            aria-label="Clear"
                            onClick={(e) => {
                                e.stopPropagation()
                                clear()
                            }}
                            className="text-text/50 hover:text-text"
                        >
                            ×
                        </span>
                    )}
                    <CalendarIcon />
                </span>
            </button>

            {open && (
                <div
                    ref={panelRef}
                    className={`absolute z-50 mt-1 max-w-[95vw] overflow-x-auto rounded-md border border-text/10 bg-overlay shadow-xl ${align === "right" ? "right-0" : "left-0"
                        }`}
                >
                    <div className="flex w-max">
                        <div className="flex w-40 shrink-0 flex-col gap-1 border-r border-text/10 bg-pale p-2">
                            {PREDEFINED_RANGES.map((r) => (
                                <button
                                    key={r.label}
                                    type="button"
                                    onClick={() => applyPredefined(r.getRange)}
                                    className="whitespace-nowrap rounded px-3 py-1.5 text-left text-sm text-text hover:bg-paper hover:text-primary"
                                >
                                    {r.label}
                                </button>
                            ))}
                        </div>

                        <div className="shrink-0">
                            <div className="flex divide-x divide-text/10">
                                <Calendar
                                    monthDate={leftMonth}
                                    start={startDate}
                                    end={endDate}
                                    hoverDate={hoverDate}
                                    onSelectDay={commitDay}
                                    onHoverDay={setHoverDate}
                                    onPrevMonth={() => setLeftMonth((m) => addMonths(m, -1))}
                                    onNextMonth={() => setLeftMonth((m) => addMonths(m, 1))}
                                    showNextNav={false}
                                />
                                <Calendar
                                    monthDate={rightMonth}
                                    start={startDate}
                                    end={endDate}
                                    hoverDate={hoverDate}
                                    onSelectDay={commitDay}
                                    onHoverDay={setHoverDate}
                                    onPrevMonth={() => setLeftMonth((m) => addMonths(m, -1))}
                                    onNextMonth={() => setLeftMonth((m) => addMonths(m, 1))}
                                    showPrevNav={false}
                                />
                            </div>
                            <div className="flex items-center justify-between border-t border-text/10 px-3 py-2">
                                <span className="whitespace-nowrap text-xs text-text/60">
                                    {p.start ? formatLabel(startDate) : "Start"} ~{" "}
                                    {p.end ? formatLabel(endDate) : "End"}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => { p.onSubmit?.(); setOpen(false) }}
                                    disabled={!p.start || !p.end}
                                    className="rounded-md bg-primary px-3 py-1 text-xs font-medium text-paper disabled:cursor-not-allowed disabled:bg-pale disabled:text-text/40"
                                >
                                    OK
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

export default DatePicker