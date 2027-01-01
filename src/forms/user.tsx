import { useEffect, useState } from "react"
import Modal from "../components/Modal"
import Dropdown from "../components/Dropdown"
import { User } from "../pages/admin/users"
import PhoneField, { isValidPhone } from "../components/PhoneField"
import Switch from "../components/Switch"
import { toE164 } from "../api/payment"
import { notifyError } from "../utils/notify"

export interface UserFormValues {
    name: string
    email: string
    phone: string
    role: string
    /** Send the generated sign-in details (create only). */
    sendInvite?: boolean
}

export interface UserFormModalProps {
    open: boolean
    onClose: () => void
    onSubmit: (values: UserFormValues) => void
    initialValue?: User | null
    /** Disables the submit button and swaps its label while a request is in flight. */
    submitting?: boolean
}

const ROLE_OPTIONS = ["Hotspot Admin", "Hotspot Manager", "Agent"]
// const HOTSPOT_OPTIONS = ["Fog7 5G Wi-Fi", "Fog7 2.4G Wi-Fi"]

const emptyForm: UserFormValues = {
    name: "",
    email: "",
    phone: "",
    role: "Agent",
    sendInvite: true,
}

const labelClass = "text-sm text-text/60 mb-1 block"
const fieldWrapClass = "bg-field rounded-lg h-12 flex items-center w-full focus-within:ring-2 focus-within:ring-primary/30"
const bareInputClass = "bg-transparent outline-none w-full h-full px-4"

interface ModeCopy {
    heading: string
    description: string
    submitLabel: string
}

const MODE_COPY: Record<"create" | "edit", ModeCopy> = {
    create: { heading: "Add a team member", description: "They get their own sign-in. Agents sell vouchers. Hotspot Managers sell too, collect the agents' cash and can watch the routers.", submitLabel: "Add member" },
    edit: { heading: "Edit user", description: "Update this user's details", submitLabel: "Save changes" },
}

interface TextFieldProps {
    label: string
    value: string
    onChange: (value: string) => void
    placeholder?: string
}

const TextField = ({ label, value, onChange, placeholder }: TextFieldProps) => (
    <div>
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

const UserFormModal = ({ open, onClose, onSubmit, initialValue, submitting = false }: UserFormModalProps) => {
    const [form, setForm] = useState<UserFormValues>(emptyForm)

    useEffect(() => {
        if (open) {
            setForm(
                initialValue
                    ? {
                        name: initialValue.name,
                        email: initialValue.email,
                        phone: toE164(initialValue.phone ?? ""),
                        role: initialValue.role,
                    }
                    : emptyForm
            )
        }
    }, [open, initialValue])

    const mode: "create" | "edit" = initialValue ? "edit" : "create"
    const copy = MODE_COPY[mode]

    const handleSubmit = () => {
        if (submitting) return
        if (!isValidPhone(form.phone)) return notifyError("Enter a valid phone number.")
        onSubmit(form)
    }

    return (
        <Modal
            open={open}
            onClose={onClose}
            position="right"
            actions={
                <div className="flex gap-3 justify-end w-full">
                    <button type="button" onClick={onClose} disabled={submitting} className="h-11 px-5 rounded-lg text-text/70 disabled:opacity-50 bg-text/[0.04]">
                        Cancel
                    </button>
                    <button type="button" onClick={handleSubmit} disabled={submitting} className="h-11 px-5 rounded-lg bg-primary text-paper disabled:opacity-50">
                        {submitting ? "Saving…" : copy.submitLabel}
                    </button>
                </div>
            }
        >
            <div className="flex flex-col gap-4 p-1">
                <div>
                    <h3 className="text-lg font-semibold">{copy.heading}</h3>
                    <p className="text-sm text-text/40">{copy.description}</p>
                </div>

                <TextField label="Full name" value={form.name} onChange={name => setForm(p => ({ ...p, name }))} placeholder="Jane Doe" />
                <TextField label="Email" value={form.email} onChange={email => setForm(p => ({ ...p, email }))} placeholder="jane@example.com" />
                <PhoneField label="Phone" value={form.phone} onChange={phone => setForm(p => ({ ...p, phone }))} />

                {/* <div>
                    <label className={labelClass}>Hotspot</label>
                    <Dropdown

                        value={form.hotspot}
                        onChange={hotspot => setForm(p => ({ ...p, hotspot }))}
                        options={HOTSPOT_OPTIONS}
                        placeholder="Select hotspot"
                    />
                </div> */}

                <div>
                    <label className={labelClass}>Role</label>
                    <Dropdown
                        value={form.role}
                        onChange={role => setForm(p => ({ ...p, role }))}
                        options={ROLE_OPTIONS}
                        placeholder="Select role"
                    />
                </div>

                {mode === "create" && (
                    <div className="flex items-center justify-between gap-4 rounded-lg bg-text/[0.03] px-4 py-3">
                        <div>
                            <p className="text-sm font-medium">Send an invitation</p>
                            <p className="text-xs text-text/45">Sends the sign-in link and a temporary password. You can also share them on WhatsApp next.</p>
                        </div>
                        <Switch checked={form.sendInvite !== false} onChange={v => setForm(p => ({ ...p, sendInvite: v }))} aria-label="Send an invitation" />
                    </div>
                )}
            </div>
        </Modal>
    )
}

export default UserFormModal