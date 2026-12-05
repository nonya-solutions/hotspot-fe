import UG from "country-flag-icons/react/3x2/UG"
import KE from "country-flag-icons/react/3x2/KE"
import TZ from "country-flag-icons/react/3x2/TZ"
import RW from "country-flag-icons/react/3x2/RW"
import { getCurrency } from "../utils/currency"

type Flag = typeof UG
const FLAGS: Record<string, { flag: Flag; name: string }> = {
    UG: { flag: UG, name: "Uganda" },
    KE: { flag: KE, name: "Kenya" },
    TZ: { flag: TZ, name: "Tanzania" },
    RW: { flag: RW, name: "Rwanda" },
}
const CURRENCY_COUNTRY: Record<string, string> = { UGX: "UG", KES: "KE", TZS: "TZ", RWF: "RW" }

/** Flag + currency prefix for money inputs (the business currency unless given). */
export const CurrencyTag = ({ className = "", currency, country }: { className?: string; currency?: string; country?: string }) => {
    currency = currency || getCurrency()
    const f = FLAGS[country || CURRENCY_COUNTRY[currency] || ""]
    return (
        <span className={`flex items-center gap-1.5 pl-4 pr-2 select-none shrink-0 ${className}`}>
            {f && <f.flag title={f.name} className="h-3.5 w-auto rounded-[2px] shadow-[0_0_0_1px_rgb(0_0_0/0.08)]" />}
            <span className="text-sm font-medium text-text/60">{currency}</span>
        </span>
    )
}

/**
 * Amount input: flag + currency prefix (business currency unless given), digits only,
 * thousands separators while typing. `value` is the digits ("150000").
 */
const MoneyField = ({
    label,
    value,
    onChange,
    placeholder = "0",
    hint,
    currency,
    country,
}: {
    label?: string
    value: string
    onChange: (digits: string) => void
    placeholder?: string
    hint?: string
    currency?: string
    country?: string
}) => (
    <div className="w-full">
        {label && <label className="text-sm text-text/60 mb-1 block">{label}</label>}
        <div className="bg-field rounded-lg h-12 flex items-center w-full focus-within:ring-2 focus-within:ring-primary/30">
            <CurrencyTag currency={currency} country={country} />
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
