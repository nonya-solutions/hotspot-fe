import { useCallback, useLayoutEffect, useRef, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import valid from "card-validator"
import { Listbox, ListboxButton, ListboxOption, ListboxOptions } from "@headlessui/react"
import { CaretDownIcon, CheckIcon, HandPointingIcon, XIcon } from "@phosphor-icons/react"
import BankLogo, { BANKS } from "./BankLogo"

/**
 * A bank card that IS the form: the bank is picked on the card face and
 * the number, holder name (and optionally expiry/CVC) are typed straight
 * onto it. A moving tutor - a bubble with a pointing hand - glides across
 * the card to whichever field should be filled next (or the one in focus),
 * explains it, and the target area is softly highlighted.
 *
 * Values are emitted raw: number as digits only, expiry as "MM/YY".
 */

export interface BankCardValue {
    number: string
    name: string
    expiry: string
    cvc: string
}

export type BankCardField = keyof BankCardValue
type Spot = BankCardField | "bank"

interface Props {
    value: BankCardValue
    onChange: (v: BankCardValue) => void
    fields?: BankCardField[]
    label?: string
    /** Selected bank (by name). */
    bank?: string
    /** When given, the bank is chosen on the card face. */
    onBankChange?: (bank: string) => void
}

export const emptyCard: BankCardValue = { number: "", name: "", expiry: "", cvc: "" }

const fieldOk = (v: BankCardValue, f: BankCardField) => {
    switch (f) {
        case "number": return valid.number(v.number).isValid
        case "name": return v.name.trim().length >= 2
        case "expiry": return valid.expirationDate(v.expiry).isValid
        case "cvc": return valid.cvv(v.cvc, valid.number(v.number).card?.code.size ?? 3).isValid
    }
}

/** True when every requested field is valid. */
export const isCardComplete = (v: BankCardValue, fields: BankCardField[] = ["number", "name", "expiry", "cvc"]) =>
    fields.every(f => fieldOk(v, f))

const formatNumber = (digits: string) => {
    const gaps = valid.number(digits).card?.gaps ?? [4, 8, 12]
    let out = ""
    for (let i = 0; i < digits.length; i++) {
        if (gaps.includes(i)) out += " "
        out += digits[i]
    }
    return out
}

const formatExpiry = (raw: string) => {
    const d = raw.replace(/\D/g, "").slice(0, 4)
    if (d.length === 1 && Number(d) > 1) return `0${d}`
    return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d
}

const HELP: Record<Spot, string> = {
    bank: "Tap “Choose bank” at the top of the card and pick the bank that issued it.",
    number: "Type the long number printed on the front of the card. Spaces are added for you.",
    name: "Type the card holder's name exactly as it appears on the card.",
    expiry: "Enter the expiry date shown on the card as MM/YY.",
    cvc: "Enter the 3 or 4 digit security code from the back of the card.",
}

const Chip = () => (
    <svg width="40" height="30" viewBox="0 0 40 30" aria-hidden className="drop-shadow-sm">
        <rect x="0.5" y="0.5" width="39" height="29" rx="6" fill="#e8c76a" stroke="#c9a544" />
        <path d="M0 10h13M0 20h13M27 10h13M27 20h13M13 0v30M27 0v30M13 15h14" stroke="#b8932f" strokeWidth="1.2" fill="none" />
    </svg>
)

const field = "bg-transparent outline-none text-white placeholder:text-white/45 w-full caret-white"
const tag = "text-[10px] uppercase tracking-[0.14em] text-white/60"
/** Soft highlight around the area the guide points at. */
const spotlight = (on: boolean) =>
    `rounded-lg -mx-1.5 px-1.5 transition-colors ${on ? "bg-white/15 ring-1 ring-white/40" : ""}`

/** Bank picker that lives on the card face. */
const BankPicker = ({ bank, onChange, onFocus, highlight }: { bank?: string; onChange: (b: string) => void; onFocus: () => void; highlight: boolean }) => (
    <Listbox value={bank ?? ""} onChange={onChange}>
        <ListboxButton
            onFocus={onFocus}
            className={`flex items-center gap-2 min-w-0 py-1 -my-1 outline-none hover:bg-white/10 data-[open]:bg-white/10 ${spotlight(highlight)}`}
        >
            {bank ? <BankLogo name={bank} size={28} /> : null}
            <span className={`text-sm font-medium truncate ${bank ? "text-white" : "text-white/80"}`}>{bank || "Choose bank"}</span>
            <CaretDownIcon weight="fill" size={11} className="shrink-0 text-white/70" />
        </ListboxButton>
        <ListboxOptions
            anchor={{ to: "bottom start", gap: 6 }}
            transition
            className="z-[100] w-64 max-h-72 overflow-auto rounded-lg border border-text/10 bg-overlay py-1 shadow-xl outline-none transition duration-100 ease-out data-[closed]:scale-95 data-[closed]:opacity-0"
        >
            {BANKS.map(b => (
                <ListboxOption
                    key={b.name}
                    value={b.name}
                    className="group flex cursor-pointer items-center justify-between gap-3 px-3 py-2 text-sm text-text/80 select-none data-[focus]:bg-text/5 data-[selected]:text-primary data-[selected]:font-medium"
                >
                    <span className="flex items-center gap-2.5 min-w-0">
                        <BankLogo institution={b} size={26} />
                        <span className="truncate">{b.name}</span>
                    </span>
                    <CheckIcon size={14} weight="bold" className="invisible shrink-0 group-data-[selected]:visible" />
                </ListboxOption>
            ))}
        </ListboxOptions>
    </Listbox>
)


export default function BankCardInput({
    value,
    onChange,
    fields = ["number", "name", "expiry", "cvc"],
    label,
    bank,
    onBankChange,
}: Props) {
    const [touched, setTouched] = useState<Partial<Record<BankCardField, boolean>>>({})
    const [focused, setFocused] = useState<Spot | null>(null)
    const [dismissed, setDismissed] = useState(false)
    const card = valid.number(value.number).card
    const maxDigits = card ? Math.max(...card.lengths) : 19
    const cvcSize = card?.code.size ?? 3
    const has = (f: BankCardField) => fields.includes(f)
    const set = (patch: Partial<BankCardValue>) => onChange({ ...value, ...patch })
    const blur = (f: BankCardField) => () => {
        setTouched(t => ({ ...t, [f]: true }))
        setFocused(null)
    }

    // Steps in order; the tutor follows the field in focus, otherwise the
    // first one still to do.
    const steps: Spot[] = [...(onBankChange ? (["bank"] as Spot[]) : []), ...fields]
    const done = (s: Spot) => (s === "bank" ? Boolean(bank) : fieldOk(value, s))
    const next = steps.find(s => !done(s)) ?? null
    const active = focused ?? next

    const errorFor = (s: Spot | null): string | null => {
        if (s === "number" && touched.number && value.number && !fieldOk(value, "number")) return "That number doesn't look right. Check the digits on the front of the card."
        if (s === "expiry" && touched.expiry && value.expiry && !fieldOk(value, "expiry")) return "This date is invalid or already past."
        if (s === "cvc" && touched.cvc && value.cvc && !fieldOk(value, "cvc")) return `The ${card?.code.name ?? "security code"} should be ${cvcSize} digits.`
        return null
    }
    // An error on any touched field takes the tutor there.
    const errorSpot = (["number", "expiry", "cvc"] as Spot[]).find(s => errorFor(s)) ?? null
    const target = focused ?? errorSpot ?? next
    const error = errorFor(target)

    /* ---- tutor positioning ---- */
    const cardRef = useRef<HTMLDivElement>(null)
    const spots = useRef<Partial<Record<Spot, HTMLElement | null>>>({})
    const refFor = (s: Spot) => (el: HTMLElement | null) => { spots.current[s] = el }

    /**
     * Lead to the next unfinished step after `from`: move focus there (the
     * tutor follows focus). With nothing left, release focus so the tutor
     * can bow out.
     */
    const advance = (from: Spot, v: BankCardValue = value, b: string | undefined = bank) => {
        const isDone = (s: Spot) => (s === "bank" ? Boolean(b) : fieldOk(v, s))
        const order = steps.slice(steps.indexOf(from) + 1).concat(steps.slice(0, steps.indexOf(from)))
        const to = order.find(s => !isDone(s))
        requestAnimationFrame(() => {
            if (!to) {
                (document.activeElement as HTMLElement | null)?.blur()
                setFocused(null)
                return
            }
            const el = spots.current[to]?.querySelector<HTMLElement>("input, button")
            el?.focus()
            setFocused(to)
        })
    }
    const [pos, setPos] = useState<{ x: number; y: number; above: boolean; arrow: number; w: number } | null>(null)

    const measure = useCallback(() => {
        const host = cardRef.current
        const el = target ? spots.current[target] : null
        if (!host || !el) return setPos(null)
        const h = host.getBoundingClientRect()
        const r = el.getBoundingClientRect()
        const above = target !== "bank" // top row: bubble goes below; others: above
        const anchorX = r.left - h.left + Math.min(r.width / 2, 48)
        // The bubble scales with the card instead of a fixed size.
        const w = Math.round(h.width * 0.62)
        const x = Math.max(8, Math.min(anchorX - 28, h.width - w - 8))
        const y = above ? r.top - h.top - 10 : r.bottom - h.top + 10
        setPos({ x, y, above, w, arrow: Math.max(14, Math.min(anchorX - x, w - 14)) })
    }, [target])

    useLayoutEffect(() => {
        measure()
        const host = cardRef.current
        if (!host) return
        const ro = new ResizeObserver(measure)
        ro.observe(host)
        return () => ro.disconnect()
    }, [measure])

    const showTutor = !dismissed && Boolean(target) && Boolean(pos)

    return (
        <div className="w-full">
            {label && <label className="text-sm text-text/60 mb-1 block">{label}</label>}

            <div
                ref={cardRef}
                className={`relative w-full aspect-[1.586] min-h-[200px] rounded-xl p-5 sm:p-7 flex flex-col justify-between shadow-xl text-white ${error ? "ring-2 ring-danger/50" : ""}`}
                style={{
                    background:
                        "radial-gradient(120% 140% at 100% 0%, color-mix(in srgb, var(--color-primary) 70%, #ffffff) 0%, transparent 45%)," +
                        "linear-gradient(135deg, color-mix(in srgb, var(--color-primary) 60%, #000) 0%, var(--color-primary) 100%)",
                }}
            >
                <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl">
                    <span className="absolute -right-16 -bottom-20 h-64 w-64 rounded-full border border-white/10" />
                    <span className="absolute -right-6 -bottom-28 h-64 w-64 rounded-full border border-white/10" />
                </span>

                <div className="relative flex items-start justify-between gap-3">
                    <div ref={refFor("bank")} className="min-w-0">
                        {onBankChange ? (
                            <BankPicker
                                bank={bank}
                                onChange={b => { onBankChange(b); advance("bank", value, b) }}
                                onFocus={() => setFocused("bank")}
                                highlight={target === "bank"}
                            />
                        ) : (
                            <div className="flex items-center gap-2 min-w-0">
                                {bank && <BankLogo name={bank} size={28} />}
                                <span className="text-sm font-medium truncate text-white/90">{bank || "Bank card"}</span>
                            </div>
                        )}
                    </div>
                    <span className="text-sm sm:text-base font-bold italic tracking-wide text-white/90 whitespace-nowrap">{card?.niceType ?? ""}</span>
                </div>

                <div className="relative flex flex-col gap-2">
                    <Chip />
                    {has("number") && (
                        <div ref={refFor("number")} className={`py-0.5 ${spotlight(target === "number")}`}>
                            <input
                                aria-label="Card number"
                                className={`${field} font-mono text-lg sm:text-2xl tracking-[0.12em]`}
                                inputMode="numeric"
                                autoComplete="cc-number"
                                placeholder="•••• •••• •••• ••••"
                                value={formatNumber(value.number)}
                                onFocus={() => setFocused("number")}
                                onBlur={blur("number")}
                                onChange={e => {
                                    const number = e.target.value.replace(/\D/g, "").slice(0, maxDigits)
                                    set({ number })
                                    const v = valid.number(number)
                                    // Hand off once the number is valid at the card's usual length.
                                    if (v.isValid && v.card && number.length >= Math.min(...v.card.lengths) && number.length > value.number.length) {
                                        advance("number", { ...value, number })
                                    }
                                }}
                            />
                        </div>
                    )}
                </div>

                <div className="relative flex items-end justify-between gap-4">
                    {has("name") && (
                        <div ref={refFor("name")} className={`flex-1 min-w-0 py-0.5 ${spotlight(target === "name")}`}>
                            <p className={tag}>Card holder</p>
                            <input
                                aria-label="Name on card"
                                className={`${field} uppercase text-sm sm:text-base tracking-wider`}
                                autoComplete="cc-name"
                                placeholder="FULL NAME"
                                value={value.name}
                                onFocus={() => setFocused("name")}
                                onBlur={blur("name")}
                                onChange={e => set({ name: e.target.value.slice(0, 26) })}
                                onKeyDown={e => {
                                    if (e.key === "Enter") {
                                        e.preventDefault()
                                        advance("name")
                                    }
                                }}
                            />
                        </div>
                    )}
                    {has("expiry") && (
                        <div ref={refFor("expiry")} className={`w-16 shrink-0 py-0.5 ${spotlight(target === "expiry")}`}>
                            <p className={tag}>Expires</p>
                            <input
                                aria-label="Expiry"
                                className={`${field} font-mono text-sm`}
                                inputMode="numeric"
                                autoComplete="cc-exp"
                                placeholder="MM/YY"
                                value={value.expiry}
                                onFocus={() => setFocused("expiry")}
                                onBlur={blur("expiry")}
                                onChange={e => {
                                    const expiry = formatExpiry(e.target.value)
                                    set({ expiry })
                                    if (expiry.length === 5 && valid.expirationDate(expiry).isValid) advance("expiry", { ...value, expiry })
                                }}
                            />
                        </div>
                    )}
                    {has("cvc") && (
                        <div ref={refFor("cvc")} className={`w-12 shrink-0 py-0.5 ${spotlight(target === "cvc")}`}>
                            <p className={tag}>{card?.code.name ?? "CVC"}</p>
                            <input
                                aria-label="Security code"
                                className={`${field} font-mono text-sm`}
                                inputMode="numeric"
                                type="password"
                                autoComplete="cc-csc"
                                placeholder={"•".repeat(cvcSize)}
                                value={value.cvc}
                                onFocus={() => setFocused("cvc")}
                                onBlur={blur("cvc")}
                                onChange={e => {
                                    const cvc = e.target.value.replace(/\D/g, "").slice(0, cvcSize)
                                    set({ cvc })
                                    if (cvc.length === cvcSize) advance("cvc", { ...value, cvc })
                                }}
                            />
                        </div>
                    )}
                </div>

                {/* Moving tutor */}
                <AnimatePresence>
                    {showTutor && pos && target && (
                        <motion.div
                            key="tutor"
                            role="status"
                            aria-live="polite"
                            initial={{ opacity: 0, scale: 0.9, x: pos.x, y: pos.y }}
                            animate={{ opacity: 1, scale: 1, x: pos.x, y: pos.y }}
                            exit={{ opacity: 0, scale: 0.9 }}
                            transition={{ type: "spring", stiffness: 260, damping: 26 }}
                            style={{ width: pos.w }}
                            className="pointer-events-none absolute left-0 top-0 z-20"
                        >
                            {/* flip above the target without touching the animated y */}
                            <div className={pos.above ? "-translate-y-full" : ""}>
                            <div className={`pointer-events-auto relative rounded-xl px-3 py-2.5 shadow-2xl border text-xs leading-snug ${error ? "bg-danger text-white border-danger" : "bg-overlay text-text border-text/10"}`}>
                                {/* arrow toward the target */}
                                <span
                                    className={`absolute h-3 w-3 rotate-45 ${error ? "bg-danger" : "bg-overlay border-text/10"} ${pos.above ? "-bottom-1.5 border-r border-b" : "-top-1.5 border-l border-t"}`}
                                    style={{ left: pos.arrow - 6 }}
                                />
                                <div className="relative flex items-start gap-2">
                                    <motion.span
                                        animate={{ y: pos.above ? [0, 3, 0] : [0, -3, 0] }}
                                        transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }}
                                        className={`shrink-0 mt-px ${error ? "text-white" : "text-primary"}`}
                                    >
                                        <HandPointingIcon size={16} weight="fill" className={pos.above ? "rotate-180" : ""} />
                                    </motion.span>
                                    <AnimatePresence mode="wait" initial={false}>
                                        <motion.p
                                            key={`${target}-${Boolean(error)}`}
                                            initial={{ opacity: 0, y: 4 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, y: -4 }}
                                            transition={{ duration: 0.15 }}
                                            className="flex-1"
                                        >
                                            {!error && <span className="font-semibold">Step {steps.indexOf(target) + 1} of {steps.length} · </span>}
                                            {error ?? (done(target)
                                                ? (steps.some(x => x !== target && !done(x))
                                                    ? "Looks good. Press Enter to go to the next step."
                                                    : "Looks good. You're all set.")
                                                : HELP[target])}
                                        </motion.p>
                                    </AnimatePresence>
                                    <button
                                        type="button"
                                        aria-label="Hide tips"
                                        onClick={() => setDismissed(true)}
                                        className={`shrink-0 -mr-1 -mt-0.5 p-0.5 rounded-lg ${error ? "text-white/70 hover:text-white" : "text-text/40 hover:text-text"}`}
                                    >
                                        <XIcon size={12} weight="bold" />
                                    </button>
                                </div>
                            </div>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            {/* Progress + way back to the tips */}
            <div className="mt-3 flex items-center gap-3">
                <div className="flex flex-1 gap-1.5">
                    {steps.map(s => (
                        <span key={s} className={`h-1 flex-1 rounded-full transition-colors ${done(s) ? "bg-primary" : s === active ? "bg-primary/40" : "bg-text/10"}`} />
                    ))}
                </div>
                {dismissed && next && (
                    <button type="button" onClick={() => setDismissed(false)} className="text-xs text-primary hover:underline whitespace-nowrap">
                        Show tips
                    </button>
                )}
            </div>
        </div>
    )
}
