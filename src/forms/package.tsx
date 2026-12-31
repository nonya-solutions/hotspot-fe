import { useEffect, useState } from "react"
import Modal from "../components/Modal"
import { Package } from "../pages/admin/packages"
import Switch from "../components/Switch"
import Checkbox from "../components/Checkbox"
import Dropdown from "../components/Dropdown"
import { CurrencyTag } from "../components/MoneyField"
import { amountProblem } from "../utils/currency"
import { notifyError } from "../utils/notify"

export interface PackageFormValues {
    name: string
    price: string
    duration: string
    dataLimit: string
    speedLimit: string
    isActive: boolean
}

export interface PackageFormModalProps {
    open: boolean
    onClose: () => void
    onSubmit: (values: PackageFormValues) => void
    initialValue?: Package | null
    /** Disables the submit button and swaps its label while a request is in flight. */
    submitting?: boolean
    /** A PPPoE plan rather than a hotspot package. */
    pppoe?: boolean
}

const emptyForm: PackageFormValues = {
    name: "",
    price: "",
    duration: "",
    dataLimit: "",
    speedLimit: "",
    isActive: false,
}

const labelClass = "text-sm text-text/60 mb-1 block"
const fieldWrapClass = "bg-field rounded-lg h-12 flex items-center w-full focus-within:ring-2 focus-within:ring-primary/30"
const bareInputClass = "bg-transparent outline-none w-full h-full px-4"

/* ---------- Shared primitives ---------- */


/** Formats digits with thousands separators, e.g. 12000 -> "12,000" */
const formatThousands = (digits: string) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",")

/**
 * Numeric input with comma-formatted display and no native up/down spinners.
 * Internally keeps a plain digit string; displays it formatted; strips
 * everything but digits on change so pasted or typed junk can't sneak in.
 */
interface NumberFieldProps {
    value: string
    onChange: (digits: string) => void
    placeholder?: string
    className?: string
}

const NumberField = ({ value, onChange, placeholder, className = "" }: NumberFieldProps) => (
    <input
        className={`${bareInputClass} ${className}`}
        type="text"
        inputMode="numeric"
        value={formatThousands(value)}
        onChange={e => onChange(e.target.value.replace(/\D/g, ""))}
        placeholder={placeholder}
    />
)

/* ---------- Field components ---------- */

interface FieldProps {
    label: string
    value: string
    onChange: (value: string) => void
    placeholder?: string
}

/** Plain text field — package name, free-form label */
const TextField = ({ label, value, onChange, placeholder }: FieldProps) => (
    <div className="flex-1">
        <label className={labelClass}>{label}</label>
        <div className={fieldWrapClass}>
            <input
                className={bareInputClass}
                value={value}
                onChange={e => onChange(e.target.value)}
                placeholder={placeholder}
            />
        </div>
    </div>
)

/** Currency field — formatted numeric input with a business currency prefix */
const CurrencyField = ({ label, value, onChange, placeholder }: FieldProps) => (
    <div className="flex-1">
        <label className={labelClass}>{label}</label>
        <div className={fieldWrapClass}>
            <CurrencyTag />
            <NumberField className="pl-0" value={value} onChange={onChange} placeholder={placeholder} />
        </div>
    </div>
)

/** Duration field — formatted numeric value + custom unit dropdown (HRS / MINS / DAYS) */
const DURATION_UNITS = ["HRS", "MINS", "DAYS"] as const

const DurationField = ({ label, value, onChange }: FieldProps) => {
    const match = value.match(/^(\d*)\s*(HRS|MINS|DAYS)?$/i)
    const amount = match?.[1] ?? ""
    const unit = (match?.[2]?.toUpperCase() as (typeof DURATION_UNITS)[number]) || "HRS"

    const setAmount = (next: string) => onChange(`${next} ${unit}`.trim())
    const setUnit = (next: string) => onChange(`${amount} ${next}`.trim())

    return (
        <div className="flex-1">
            <label className={labelClass}>{label}</label>
            <div className={fieldWrapClass}>
                <NumberField value={amount} onChange={setAmount} placeholder="8" />
                <Dropdown variant="inline" value={unit} options={DURATION_UNITS} onChange={setUnit} />
            </div>
        </div>
    )
}

/** Data limit field — formatted numeric value + custom unit dropdown, with an Unlimited toggle */
const DATA_UNITS = ["MB", "GB"] as const

const DataLimitField = ({ label, value, onChange }: FieldProps) => {
    const isUnlimited = value.trim().toLowerCase() === "unlimited"
    const match = value.match(/^(\d*)\s*(MB|GB)?$/i)
    const amount = match?.[1] ?? ""
    const unit = (match?.[2]?.toUpperCase() as (typeof DATA_UNITS)[number]) || "GB"

    const setAmount = (next: string) => onChange(`${next} ${unit}`.trim())
    const setUnit = (next: string) => onChange(`${amount} ${next}`.trim())

    return (
        <div className="flex-1">
            <div className="flex items-center justify-between mb-1">
                <label className={labelClass + " mb-0"}>{label}</label>
                <label className="flex items-center gap-1.5 text-xs text-text/50 cursor-pointer select-none">
                    <Checkbox
                        checked={isUnlimited}
                        onChange={() => onChange(!isUnlimited ? "unlimited" : "")}
                    />
                    Unlimited
                </label>
            </div>
            {isUnlimited ? (
                <div className={fieldWrapClass + " px-4 text-text/40"}>Unlimited</div>
            ) : (
                <div className={fieldWrapClass}>
                    <NumberField value={amount} onChange={setAmount} placeholder="500" />
                    <Dropdown variant="inline" value={unit} options={DATA_UNITS} onChange={setUnit} />
                </div>
            )}
        </div>
    )
}

/** Speed limit field — formatted numeric value with fixed mbps suffix */
const SpeedLimitField = ({ label, value, onChange, placeholder }: FieldProps) => {
    const amount = value.replace(/mbps$/i, "").trim()
    return (
        <div className="flex-1">
            <label className={labelClass}>{label}</label>
            <div className={fieldWrapClass}>
                <NumberField
                    value={amount}
                    onChange={next => onChange(next ? `${next}mbps` : "")}
                    placeholder={placeholder}
                />
                <span className="pr-4 pl-1 text-text/40 select-none">mbps</span>
            </div>
        </div>
    )
}

/** Active status — toggle switch, not a checkbox, since it reads as an on/off state */
interface ToggleFieldProps {
    label: string
    description?: string
    checked: boolean
    onChange: (checked: boolean) => void
}

const ToggleField = ({ label, description, checked, onChange }: ToggleFieldProps) => (
    <div className="flex items-center justify-between gap-4 bg-pale rounded-lg min-h-14 py-2 px-4">
        <div>
            <p className="text-sm font-medium">{label}</p>
            {description && <p className="text-xs text-text/40">{description}</p>}
        </div>
        <Switch checked={checked} onChange={(c) => onChange(c)} />
    </div>
)

/* ---------- Main modal ---------- */

const PackageFormModal = ({ open, onClose, onSubmit, initialValue, submitting = false, pppoe = false }: PackageFormModalProps) => {
    const [form, setForm] = useState<PackageFormValues>(emptyForm)

    useEffect(() => {
        if (open) {
            setForm(
                initialValue
                    ? {
                        name: initialValue.name,
                        price: initialValue.price,
                        duration: initialValue.duration,
                        dataLimit: initialValue.dataLimit,
                        speedLimit: initialValue.speedLimit,
                        isActive: initialValue.isActive,
                    }
                    : pppoe ? { ...emptyForm, duration: "30 DAYS", dataLimit: "unlimited", isActive: true } : emptyForm
            )
        }
    }, [open, initialValue, pppoe])

    const update = <K extends keyof PackageFormValues>(key: K, value: PackageFormValues[K]) => {
        setForm(prev => ({ ...prev, [key]: value }))
    }

    // A free package is one priced 0; the login page gives it out without a payment.
    const free = !pppoe && form.price !== "" && Number(form.price) === 0
    const priceError = form.price === "" || free ? null : amountProblem(form.price, "Price")

    const handleSubmit = () => {
        if (submitting) return
        const problem = free
            ? (/^0*[1-9]\d* (HRS|MINS|DAYS)$/i.test(form.duration) ? null : "A free package needs a duration")
            : amountProblem(form.price, "Price")
        if (problem) {
            notifyError(problem)
            return
        }
        onSubmit(form)
    }

    const isEdit = Boolean(initialValue)

    return (
        <Modal
            open={open}
            onClose={onClose}
            position="right"
            actions={
                <div className="flex gap-3 justify-end w-full">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={submitting}
                        className="h-11 px-5 rounded-lg text-text/70 disabled:opacity-50 bg-text/[0.04]"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={handleSubmit}
                        disabled={submitting}
                        className="h-11 px-5 rounded-lg bg-primary text-paper disabled:opacity-50"
                    >
                        {submitting ? "Saving…" : isEdit ? "Save changes" : pppoe ? "Create plan" : "Create package"}
                    </button>
                </div>
            }
        >
            <div className="flex flex-col gap-4">
                <div>
                    <h3 className="text-lg font-semibold">
                        {isEdit ? "Edit" : "Create"} {pppoe ? "plan" : "package"}
                    </h3>
                    <p className="text-sm text-text/40">
                        {pppoe
                            ? isEdit ? "A new price or duration applies from the next renewal, a new speed from the next connection" : "Set up a new PPPoE plan"
                            : isEdit ? "Update the details for this package" : "Set up a new hotspot package"}
                    </p>
                </div>

                <TextField
                    label="Name"
                    value={form.name}
                    onChange={v => update("name", v)}
                    placeholder={pppoe ? "e.g. Home 10 Mbps" : "e.g. 24HRS @1000"}
                />

                {!pppoe && (
                    <ToggleField
                        label="Free package"
                        description="Customers connect with one tap, as often as they like. Not limited per device."
                        checked={free}
                        onChange={v => update("price", v ? "0" : "")}
                    />
                )}

                <div className="flex flex-col gap-3">
                    {!free && (
                        <CurrencyField
                            label="Price"
                            value={form.price}
                            onChange={v => update("price", v)}
                            placeholder="1000"
                        />
                    )}
                    {priceError && <p className="text-xs text-danger -mt-1">{priceError}</p>}
                    <DurationField
                        label="Duration"
                        value={form.duration}
                        onChange={v => update("duration", v)}
                    />
                </div>

                <div className="flex gap-3 flex-col">
                    <DataLimitField
                        label="Data limit"
                        value={form.dataLimit}
                        onChange={v => update("dataLimit", v)}
                    />
                    <SpeedLimitField
                        label="Speed limit"
                        value={form.speedLimit}
                        onChange={v => update("speedLimit", v)}
                        placeholder="10"
                    />
                </div>

                <ToggleField
                    label="Active"
                    description={pppoe ? "Can be chosen for new customers" : free ? "Show this package on the login page" : "Make this package available for purchase"}
                    checked={form.isActive}
                    onChange={v => update("isActive", v)}
                />
            </div>
        </Modal>
    )
}

export default PackageFormModal