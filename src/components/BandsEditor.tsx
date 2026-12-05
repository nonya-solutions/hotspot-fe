import { PlusIcon, TrashIcon } from "@phosphor-icons/react"
import { FeeBand, parseBands } from "../utils/fees"
import { getCurrency, getMinAmount } from "../utils/currency"

/**
 * Editor for a fee band table (from / to / fee, business currency). The value is the
 * JSON the API stores; the API validates order and overlaps on save.
 */
const BandsEditor = ({ value, onChange, disabled }: { value: string; onChange: (v: string) => void; disabled?: boolean }) => {
    const bands = parseBands(value)
    const write = (next: FeeBand[]) => onChange(JSON.stringify(next))
    const set = (i: number, k: keyof FeeBand, v: string) =>
        write(bands.map((b, j) => (j === i ? { ...b, [k]: Number(v.replace(/\D/g, "") || 0) } : b)))
    const add = () => {
        const last = bands[bands.length - 1]
        const min = last ? last.max + 1 : getMinAmount()
        write([...bands, { min, max: min, fee: last?.fee ?? 0 }])
    }
    const remove = (i: number) => write(bands.filter((_, j) => j !== i))

    const cell = "h-9 w-full min-w-0 rounded-lg bg-field px-2.5 text-sm tabular-nums outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-50"

    return (
        <div className="w-full">
            <div className="grid grid-cols-[1fr_1fr_1fr_2rem] gap-2 px-1 pb-1.5 text-xs text-text/50">
                <span>From ({getCurrency()})</span>
                <span>To ({getCurrency()})</span>
                <span>Fee ({getCurrency()})</span>
                <span />
            </div>
            <div className="flex flex-col gap-1.5">
                {bands.map((b, i) => (
                    <div key={i} className="grid grid-cols-[1fr_1fr_1fr_2rem] items-center gap-2">
                        <input className={cell} inputMode="numeric" disabled={disabled} value={b.min.toLocaleString()} onChange={e => set(i, "min", e.target.value)} aria-label={`Band ${i + 1} from`} />
                        <input className={cell} inputMode="numeric" disabled={disabled} value={b.max.toLocaleString()} onChange={e => set(i, "max", e.target.value)} aria-label={`Band ${i + 1} to`} />
                        <input className={cell} inputMode="numeric" disabled={disabled} value={b.fee.toLocaleString()} onChange={e => set(i, "fee", e.target.value)} aria-label={`Band ${i + 1} fee`} />
                        <button
                            type="button"
                            onClick={() => remove(i)}
                            disabled={disabled || bands.length <= 1}
                            aria-label={`Remove band ${i + 1}`}
                            className="flex h-9 w-8 items-center justify-center rounded-lg text-text/45 transition hover:bg-danger/10 hover:text-danger disabled:opacity-30"
                        >
                            <TrashIcon size={14} />
                        </button>
                    </div>
                ))}
            </div>
            <button
                type="button"
                onClick={add}
                disabled={disabled}
                className="mt-2 flex h-9 items-center gap-1.5 rounded-lg bg-text/[0.05] px-3 text-sm text-text/75 transition hover:bg-text/[0.09] disabled:opacity-50"
            >
                <PlusIcon size={14} weight="bold" /> Add band
            </button>
        </div>
    )
}

export default BandsEditor
