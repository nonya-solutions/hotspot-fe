import UG from "country-flag-icons/react/3x2/UG"

/** "🇺🇬 UGX" prefix for money inputs. */
export const CurrencyTag = ({ className = "" }: { className?: string }) => (
    <span className={`flex items-center gap-1.5 pl-4 pr-2 select-none shrink-0 ${className}`}>
        <UG title="Uganda" className="h-3.5 w-auto rounded-[2px] shadow-[0_0_0_1px_rgb(0_0_0/0.08)]" />
        <span className="text-sm font-medium text-text/60">UGX</span>
    </span>
)

/**
 * Amount input in Uganda shillings: flag + currency prefix, digits only,
 * thousands separators while typing. `value` is the digits ("150000").
 */
const MoneyField = ({
    label,
    value,
    onChange,
    placeholder = "0",
    hint,
}: {
    label?: string
    value: string
    onChange: (digits: string) => void
    placeholder?: string
    hint?: string
}) => (
    <div className="w-full">
        {label && <label className="text-sm text-text/60 mb-1 block">{label}</label>}
        <div className="bg-field rounded-lg h-12 flex items-center w-full focus-within:ring-2 focus-within:ring-primary/30">
            <CurrencyTag />
            <span className="h-5 w-px bg-text/10" />
            <input
                className="bg-transparent outline-none w-full h-full px-3 tabular-nums font-medium"
                inputMode="numeric"
                value={value.replace(/\D/g, "").replace(/\B(?=(\d{3})+(?!\d))/g, ",")}
                onChange={e => onChange(e.target.value.replace(/\D/g, ""))}
                placeholder={placeholder}
            />
        </div>
        {hint && <p className="text-xs text-text/40 mt-1">{hint}</p>}
    </div>
)

export default MoneyField
