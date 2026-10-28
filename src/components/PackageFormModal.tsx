import { useEffect, useRef, useState } from "react"
import Modal from "./Modal"
import { Package } from "../pages/admin/packages"
import Switch from "./Switch"
import Checkbox from "./Checkbox"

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
const fieldWrapClass = "bg-pale rounded h-12 flex items-center w-full focus-within:ring-2 focus-within:ring-primary/30"
const bareInputClass = "bg-transparent outline-none w-full h-full px-4"

/* ---------- Shared primitives ---------- */

/**
 * Custom dropdown — replaces native <select> so the popover, chevron, and
 * option list match the app's own visual language instead of the OS default.
 */
interface DropdownProps<T extends string> {
    value: T
    options: readonly T[]
    onChange: (value: T) => void
    className?: string
}

function Dropdown<T extends string>({ value, options, onChange, className = "" }: DropdownProps<T>) {
    const [open, setOpen] = useState(false)
    const rootRef = useRef<HTMLDivElement>(null)

    useEffect(() => {
        if (!open) return
        const handleClick = (e: MouseEvent) => {
            if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
                setOpen(false)
            }
        }
        document.addEventListener("mousedown", handleClick)
        return () => document.removeEventListener("mousedown", handleClick)
    }, [open])

    return (
        <div ref={rootRef} className={`relative h-full shrink-0 ${className}`}>
            <button
                type="button"
                onClick={() => setOpen(o => !o)}
                className="flex items-center gap-1.5 h-full px-3 text-text/70 border-l border-text/10"
            >
                {value}
                <svg
                    width="10"
                    height="6"
                    viewBox="0 0 10 6"
                    fill="none"
                    className={`transition-transform ${open ? "rotate-180" : ""}`}
                >
                    <path d="M1 1L5 5L9 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
            </button>
            {open && (
                <div className="absolute right-0 top-[calc(100%+4px)] z-10 bg-paper rounded shadow-lg border border-text/10 py-1 min-w-[64px] overflow-hidden">
                    {options.map(opt => (
                        <button
                            key={opt}
                            type="button"
                            onClick={() => {
                                onChange(opt)
                                setOpen(false)
                            }}
                            className={`w-full text-left px-3 py-1.5 text-sm hover:bg-pale ${opt === value ? "text-primary font-medium" : "text-text/70"
                                }`}
                        >
                            {opt}
                        </button>
                    ))}
                </div>
            )}
        </div>
    )
}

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

/** Currency field — formatted numeric input with a fixed UGX prefix */
const CurrencyField = ({ label, value, onChange, placeholder }: FieldProps) => (
    <div className="flex-1">
        <label className={labelClass}>{label}</label>
        <div className={fieldWrapClass}>
            <span className="pl-4 pr-1 text-text/40 select-none">UGX</span>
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
                <Dropdown value={unit} options={DURATION_UNITS} onChange={setUnit} />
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
                    <Dropdown value={unit} options={DATA_UNITS} onChange={setUnit} />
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
    <div className="flex items-center justify-between bg-pale rounded h-14 px-4">
        <div>
            <p className="text-sm font-medium">{label}</p>
            {description && <p className="text-xs text-text/40">{description}</p>}
        </div>
        <Switch checked={checked} onChange={(c) => onChange(c)} />
    </div>
)

/* ---------- Mode copy — the create vs edit diff lives here, explicitly ---------- */

interface ModeCopy {
    heading: string
    description: string
    submitLabel: string
}

const MODE_COPY: Record<"create" | "edit", ModeCopy> = {
    create: {
        heading: "Create package",
        description: "Set up a new hotspot package",
        submitLabel: "Create package",
    },
    edit: {
        heading: "Edit package",
        description: "Update the details for this package",
        submitLabel: "Save changes",
    },
}

/* ---------- Main modal ---------- */

const PackageFormModal = ({ open, onClose, onSubmit, initialValue }: PackageFormModalProps) => {
    const [form, setForm] = useState<PackageFormValues>(emptyForm)

    const mode: "create" | "edit" = initialValue ? "edit" : "create"
    const copy = MODE_COPY[mode]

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
                    : emptyForm
            )
        }
    }, [open, initialValue])

    const update = <K extends keyof PackageFormValues>(key: K, value: PackageFormValues[K]) => {
        setForm(prev => ({ ...prev, [key]: value }))
    }

    const handleSubmit = () => {
        onSubmit(form)
    }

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
                        className="h-11 px-5 rounded border border-text/10 text-text/70"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={handleSubmit}
                        className="h-11 px-5 rounded bg-primary text-paper"
                    >
                        {copy.submitLabel}
                    </button>
                </div>
            }
        >
            <div className="flex flex-col gap-4 p-1">
                <div>
                    <h3 className="text-lg font-semibold">{copy.heading}</h3>
                    <p className="text-sm text-text/40">{copy.description}</p>
                </div>

                <TextField
                    label="Name"
                    value={form.name}
                    onChange={v => update("name", v)}
                    placeholder="e.g. 24HRS @1000"
                />

                <div className="flex flex-col gap-3">
                    <CurrencyField
                        label="Price"
                        value={form.price}
                        onChange={v => update("price", v)}
                        placeholder="1000"
                    />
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
                    description="Make this package available for purchase"
                    checked={form.isActive}
                    onChange={v => update("isActive", v)}
                />
            </div>
        </Modal>
    )
}

export default PackageFormModal