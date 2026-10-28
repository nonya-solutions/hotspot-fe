import { useEffect, useState } from "react"
import Modal from "../components/Modal"
import Switch from "../components/Switch"
import { Router } from "../pages/admin/router"

export interface RouterFormValues {
    name: string
    brand: string
    model: string
    ipAddress: string
    username: string
    password: string
    isActive: boolean
}

export interface RouterFormModalProps {
    open: boolean
    onClose: () => void
    onSubmit: (values: RouterFormValues) => void
    initialValue?: Router | null
}

const emptyForm: RouterFormValues = {
    name: "",
    brand: "MIKROTIK",
    model: "",
    ipAddress: "",
    username: "",
    password: "",
    isActive: true,
}

const labelClass = "text-sm text-text/60 mb-1 block"
const fieldWrapClass = "bg-pale rounded h-12 flex items-center w-full focus-within:ring-2 focus-within:ring-primary/30"
const bareInputClass = "bg-transparent outline-none w-full h-full px-4"

/* ---------- Field components ---------- */

interface FieldProps {
    label: string
    value: string
    onChange: (value: string) => void
    placeholder?: string
}

/** Plain text field — router name, model */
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

/** Brand field — custom dropdown of supported router vendors */
const BRANDS = ["MIKROTIK", "UBIQUITI", "CISCO", "TP-LINK"] as const

const BrandField = ({ label, value, onChange }: FieldProps) => {
    const [open, setOpen] = useState(false)

    return (
        <div className="flex-1">
            <label className={labelClass}>{label}</label>
            <div className="relative">
                <button
                    type="button"
                    onClick={() => setOpen(o => !o)}
                    className={fieldWrapClass + " px-4 justify-between"}
                >
                    <span>{value || "Select brand"}</span>
                    <svg width="10" height="6" viewBox="0 0 10 6" fill="none" className={`transition-transform ${open ? "rotate-180" : ""}`}>
                        <path d="M1 1L5 5L9 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                </button>
                {open && (
                    <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-10 bg-paper rounded shadow-lg border border-text/10 py-1 overflow-hidden">
                        {BRANDS.map(b => (
                            <button
                                key={b}
                                type="button"
                                onClick={() => {
                                    onChange(b)
                                    setOpen(false)
                                }}
                                className={`w-full text-left px-4 py-2 text-sm hover:bg-pale ${b === value ? "text-primary font-medium" : "text-text/70"}`}
                            >
                                {b}
                            </button>
                        ))}
                    </div>
                )}
            </div>
        </div>
    )
}

/** IP address field — validated-looking numeric/dot input */
const IpAddressField = ({ label, value, onChange, placeholder }: FieldProps) => (
    <div className="flex-1">
        <label className={labelClass}>{label}</label>
        <div className={fieldWrapClass}>
            <input
                className={bareInputClass + " font-mono text-sm"}
                value={value}
                onChange={e => onChange(e.target.value.replace(/[^0-9.]/g, ""))}
                placeholder={placeholder}
                inputMode="decimal"
            />
        </div>
    </div>
)

/** Password field — masked with a show/hide toggle */
const PasswordField = ({ label, value, onChange, placeholder }: FieldProps) => {
    const [visible, setVisible] = useState(false)
    return (
        <div className="flex-1">
            <label className={labelClass}>{label}</label>
            <div className={fieldWrapClass}>
                <input
                    className={bareInputClass}
                    type={visible ? "text" : "password"}
                    value={value}
                    onChange={e => onChange(e.target.value)}
                    placeholder={placeholder}
                    autoComplete="new-password"
                />
                <button
                    type="button"
                    onClick={() => setVisible(v => !v)}
                    className="pr-4 pl-1 text-xs text-text/40 shrink-0"
                >
                    {visible ? "Hide" : "Show"}
                </button>
            </div>
        </div>
    )
}

/** Active status — toggle switch */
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
        <Switch checked={checked} onChange={onChange} />
    </div>
)

/* ---------- Mode copy — the create vs edit diff lives here, explicitly ---------- */

interface ModeCopy {
    heading: string
    description: string
    submitLabel: string
    passwordPlaceholder: string
}

const MODE_COPY: Record<"create" | "edit", ModeCopy> = {
    create: {
        heading: "Add router",
        description: "Connect a new physical router to your network",
        submitLabel: "Add router",
        passwordPlaceholder: "",
    },
    edit: {
        heading: "Edit router",
        description: "Update the details for this router",
        submitLabel: "Save changes",
        passwordPlaceholder: "Leave blank to keep current",
    },
}

/* ---------- Main modal ---------- */

const RouterFormModal = ({ open, onClose, onSubmit, initialValue }: RouterFormModalProps) => {
    const [form, setForm] = useState<RouterFormValues>(emptyForm)

    const mode: "create" | "edit" = initialValue ? "edit" : "create"
    const copy = MODE_COPY[mode]

    useEffect(() => {
        if (open) {
            setForm(
                initialValue
                    ? {
                        name: initialValue.name,
                        brand: initialValue.brand,
                        model: initialValue.model,
                        ipAddress: initialValue.ipAddress,
                        username: initialValue.username,
                        password: "",
                        isActive: initialValue.isActive,
                    }
                    : emptyForm
            )
        }
    }, [open, initialValue])

    const update = <K extends keyof RouterFormValues>(key: K, value: RouterFormValues[K]) => {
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
                    placeholder="e.g. Main Router"
                />

                <div className="flex gap-3">
                    <BrandField
                        label="Brand"
                        value={form.brand}
                        onChange={v => update("brand", v)}
                    />
                    <TextField
                        label="Model"
                        value={form.model}
                        onChange={v => update("model", v)}
                        placeholder="e.g. hAP ac2"
                    />
                </div>

                <IpAddressField
                    label="IP address"
                    value={form.ipAddress}
                    onChange={v => update("ipAddress", v)}
                    placeholder="192.168.88.1"
                />

                <div className="flex gap-3">
                    <TextField
                        label="Username"
                        value={form.username}
                        onChange={v => update("username", v)}
                        placeholder="admin"
                    />
                    <PasswordField
                        label="Password"
                        value={form.password}
                        onChange={v => update("password", v)}
                        placeholder={copy.passwordPlaceholder}
                    />
                </div>

                <ToggleField
                    label="Active"
                    description="Enable this router for live traffic"
                    checked={form.isActive}
                    onChange={v => update("isActive", v)}
                />
            </div>
        </Modal>
    )
}

export default RouterFormModal