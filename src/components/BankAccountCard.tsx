import { useCallback, useLayoutEffect, useRef, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { Listbox, ListboxButton, ListboxOption, ListboxOptions } from "@headlessui/react"
import { CaretDownIcon, CheckIcon, HandPointingIcon, XIcon } from "@phosphor-icons/react"
import BankLogo, { BANKS } from "./BankLogo"

/**
 * A bank card that IS the payout form: the bank is picked on the card face,
 * and the account number and account name are typed straight onto it. A
 * moving tutor (a bubble with a pointing hand) glides to whichever field
 * should be filled next and explains it.
 *
 * It takes a bank ACCOUNT number, not a card number: payouts go to
 * accounts. Account numbers are 6-20 digits depending on the bank, shown in
 * groups of four; there is no card checksum and no expiry or CVC.
 */

export interface BankAccountValue {
    number: string
    name: string
}

type Spot = "bank" | "number" | "name"

export const ACCOUNT_MIN = 6
export const ACCOUNT_MAX = 20

export const emptyAccount: BankAccountValue = { number: "", name: "" }

const numberOk = (n: string) => n.length >= ACCOUNT_MIN && n.length <= ACCOUNT_MAX
const nameOk = (n: string) => n.trim().length >= 2

/** True when the account number and name are both usable. */
export const isAccountComplete = (v: BankAccountValue) => numberOk(v.number) && nameOk(v.name)

const group = (digits: string) => digits.replace(/(\d{4})(?=\d)/g, "$1 ")

const HELP: Record<Spot, string> = {
    bank: "Tap “Choose bank” at the top of the card and pick the bank that holds the account.",
    number: `Type the account number from a bank statement or the bank's app (${ACCOUNT_MIN}-${ACCOUNT_MAX} digits). It is not the long number on an ATM card.`,
    name: "Type the account name exactly as the bank has it, or the transfer may be returned.",
}

const Chip = () => (
    <svg width="40" height="30" viewBox="0 0 40 30" aria-hidden className="drop-shadow-sm">
        <rect x="0.5" y="0.5" width="39" height="29" rx="6" fill="#e8c76a" stroke="#c9a544" />
        <path d="M0 10h13M0 20h13M27 10h13M27 20h13M13 0v30M27 0v30M13 15h14" stroke="#b8932f" strokeWidth="1.2" fill="none" />
    </svg>
)

const field = "bg-transparent outline-none text-white placeholder:text-white/45 w-full caret-white"
const tag = "text-[10px] uppercase tracking-[0.14em] text-white/60"
const spotlight = (on: boolean) =>
    `rounded-lg -mx-1.5 px-1.5 transition-colors ${on ? "bg-white/15 ring-1 ring-white/40" : ""}`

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

export default function BankAccountCard({ value, onChange, bank, onBankChange, label }: {
    value: BankAccountValue
    onChange: (v: BankAccountValue) => void
    bank?: string
    onBankChange: (bank: string) => void
    label?: string
}) {
    const [touched, setTouched] = useState<Partial<Record<Spot, boolean>>>({})
    const [focused, setFocused] = useState<Spot | null>(null)
    const [dismissed, setDismissed] = useState(false)
    const set = (patch: Partial<BankAccountValue>) => onChange({ ...value, ...patch })
    const blur = (s: Spot) => () => {
        setTouched(t => ({ ...t, [s]: true }))
        setFocused(null)
    }

    const steps: Spot[] = ["bank", "number", "name"]
    const isDone = (s: Spot, v: BankAccountValue = value, b: string | undefined = bank) =>
        s === "bank" ? Boolean(b) : s === "number" ? numberOk(v.number) : nameOk(v.name)
    const next = steps.find(s => !isDone(s)) ?? null
    const active = focused ?? next

    const errorFor = (s: Spot | null): string | null => {
        if (s === "number" && touched.number && value.number && !numberOk(value.number))
            return `Account numbers have ${ACCOUNT_MIN}-${ACCOUNT_MAX} digits. Check it against a statement or the bank's app.`
        if (s === "name" && touched.name && value.name && !nameOk(value.name)) return "Type the full account name."
        return null
    }
    const errorSpot = (["number", "name"] as Spot[]).find(s => errorFor(s)) ?? null
    const target = focused ?? errorSpot ?? next
    const error = errorFor(target)

    const cardRef = useRef<HTMLDivElement>(null)
    const spots = useRef<Partial<Record<Spot, HTMLElement | null>>>({})
    const refFor = (s: Spot) => (el: HTMLElement | null) => { spots.current[s] = el }

    /** Move focus to the next unfinished step after `from` (the tutor follows focus). */
    const advance = (from: Spot, v: BankAccountValue = value, b: string | undefined = bank) => {
        const i = steps.indexOf(from)
        const to = steps.slice(i + 1).concat(steps.slice(0, i)).find(s => !isDone(s, v, b))
        requestAnimationFrame(() => {
            if (!to) {
                (document.activeElement as HTMLElement | null)?.blur()
                setFocused(null)
                return
            }
            spots.current[to]?.querySelector<HTMLElement>("input, button")?.focus()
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
        const above = target !== "bank"
        const anchorX = r.left - h.left + Math.min(r.width / 2, 48)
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
                        <BankPicker
                            bank={bank}
                            onChange={b => { onBankChange(b); advance("bank", value, b) }}
                            onFocus={() => setFocused("bank")}
                            highlight={target === "bank"}
                        />
                    </div>
                    <span className="text-xs sm:text-sm font-semibold tracking-wide text-white/80 whitespace-nowrap">Bank account</span>
                </div>

                <div className="relative flex flex-col gap-2">
                    <Chip />
                    <div ref={refFor("number")} className={`py-0.5 ${spotlight(target === "number")}`}>
                        <p className={tag}>Account number</p>
                        <input
                            aria-label="Account number"
                            className={`${field} font-mono text-lg sm:text-2xl tracking-[0.12em]`}
                            inputMode="numeric"
                            autoComplete="off"
                            placeholder="0000 0000 0000"
                            value={group(value.number)}
                            onFocus={() => setFocused("number")}
                            onBlur={blur("number")}
                            onChange={e => set({ number: e.target.value.replace(/\D/g, "").slice(0, ACCOUNT_MAX) })}
                            onKeyDown={e => {
                                if (e.key === "Enter") {
                                    e.preventDefault()
                                    if (numberOk(value.number)) advance("number")
                                    else setTouched(t => ({ ...t, number: true }))
                                }
                            }}
                        />
                    </div>
                </div>

                <div className="relative flex items-end justify-between gap-4">
                    <div ref={refFor("name")} className={`flex-1 min-w-0 py-0.5 ${spotlight(target === "name")}`}>
                        <p className={tag}>Account name</p>
                        <input
                            aria-label="Account name"
                            className={`${field} uppercase text-sm sm:text-base tracking-wider`}
                            autoComplete="off"
                            placeholder="NAME ON THE ACCOUNT"
                            value={value.name}
                            onFocus={() => setFocused("name")}
                            onBlur={blur("name")}
                            onChange={e => set({ name: e.target.value.slice(0, 60) })}
                            onKeyDown={e => {
                                if (e.key === "Enter") {
                                    e.preventDefault()
                                    advance("name")
                                }
                            }}
                        />
                    </div>
                    {value.number.length > 0 && (
                        <span className={`shrink-0 text-[10px] tabular-nums ${numberOk(value.number) ? "text-white/70" : "text-white/50"}`}>
                            {value.number.length} digits
                        </span>
                    )}
                </div>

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
                            <div className={pos.above ? "-translate-y-full" : ""}>
                                <div className={`pointer-events-auto relative rounded-xl px-3 py-2.5 shadow-2xl border text-xs leading-snug ${error ? "bg-danger text-white border-danger" : "bg-overlay text-text border-text/10"}`}>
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
                                                {error ?? (isDone(target)
                                                    ? (steps.some(x => x !== target && !isDone(x))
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

            <div className="mt-3 flex items-center gap-3">
                <div className="flex flex-1 gap-1.5">
                    {steps.map(s => (
                        <span key={s} className={`h-1 flex-1 rounded-full transition-colors ${isDone(s) ? "bg-primary" : s === active ? "bg-primary/40" : "bg-text/10"}`} />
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
