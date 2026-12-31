import Switch from "./Switch"
import BandsEditor from "./BandsEditor"
import DateField from "./DateField"
import type { PolicyDefinition } from "../api/platform"
import { getCurrency } from "../utils/currency"

/** Editor for one platform policy value, shaped by its definition. */
const PolicyInput = ({
    def,
    value,
    onChange,
    disabled,
}: {
    def: PolicyDefinition
    value: string
    onChange: (v: string) => void
    disabled?: boolean
}) => {
    if (def.type === "bands") {
        return <BandsEditor value={value} onChange={onChange} disabled={disabled} />
    }

    if (def.type === "boolean") {
        return <Switch checked={value === "true"} onChange={v => onChange(String(v))} disabled={disabled} aria-label={def.label} />
    }

    if (def.type === "date") {
        return <DateField value={value} onChange={onChange} disabled={disabled} placeholder={def.default || "Choose a date"} />
    }

    if (def.type === "text" || def.type === "email" || def.type === "phone") {
        return (
            <input
                type={def.type === "email" ? "email" : def.type === "phone" ? "tel" : "text"}
                className="bg-field rounded-lg h-11 w-full sm:w-72 px-3 text-sm outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-50"
                value={value}
                disabled={disabled}
                placeholder={def.type === "email" ? "name@company.com" : def.type === "phone" ? "+256 700 000000" : def.default || "Not set"}
                onChange={e => onChange(e.target.value)}
            />
        )
    }

    const prefix = def.type === "money" ? getCurrency() : null
    const suffix = def.type === "percent" ? "%" : null
    return (
        <div className="bg-field rounded-lg h-11 flex items-center w-full sm:w-48 focus-within:ring-2 focus-within:ring-primary/30">
            {prefix && <span className="pl-3 text-xs font-medium text-text/50">{prefix}</span>}
            <input
                className="bg-transparent outline-none w-full h-full px-3 text-sm tabular-nums disabled:opacity-50"
                inputMode="decimal"
                value={value}
                disabled={disabled}
                placeholder={!def.optional ? def.default : def.type === "number" ? "No limit" : def.key === "pppoe.commissionPercent" ? "Normal" : "Tiered"}
                onChange={e => onChange(e.target.value.replace(/[^\d.]/g, ""))}
            />
            {suffix && <span className="pr-3 text-sm text-text/50">{suffix}</span>}
        </div>
    )
}

export default PolicyInput
