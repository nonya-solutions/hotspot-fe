import { useEffect, useState } from "react"
import Modal from "../components/Modal"
import { Role } from "../pages/admin/roles"
import Checkbox from "../components/Checkbox"

export type PermissionAction = "read" | "write" | "delete"

export interface ResourcePermissions {
    resource: string
    actions: PermissionAction[]
}

export interface RoleFormValues {
    name: string
    permissions: ResourcePermissions[]
}

export interface RoleFormModalProps {
    open: boolean
    onClose: () => void
    onSubmit: (values: RoleFormValues) => void
    initialValue?: Role | null
    submitting?: boolean
}

const RESOURCES = ["Users", "Packages", "Routers", "Transactions", "Disbursements", "Vouchers", "Sales", "Roles"]
const ACTIONS: PermissionAction[] = ["read", "write", "delete"]

const emptyForm: RoleFormValues = {
    name: "",
    permissions: RESOURCES.map(resource => ({ resource, actions: [] })),
}

const labelClass = "text-sm text-text/60 mb-1 block"
const fieldWrapClass = "bg-pale rounded h-12 flex items-center w-full focus-within:ring-2 focus-within:ring-primary/30"
const bareInputClass = "bg-transparent outline-none w-full h-full px-4"

interface ModeCopy {
    heading: string
    description: string
    submitLabel: string
}

const MODE_COPY: Record<"create" | "edit", ModeCopy> = {
    create: {
        heading: "Create role",
        description: "Define a role and its permissions",
        submitLabel: "Create role",
    },
    edit: {
        heading: "Edit role",
        description: "Update this role's name and permissions",
        submitLabel: "Save changes",
    },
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

interface PermissionGridProps {
    permissions: ResourcePermissions[]
    onChange: (permissions: ResourcePermissions[]) => void
}

const PermissionGrid = ({ permissions, onChange }: PermissionGridProps) => {
    const toggle = (resource: string, action: PermissionAction) => {
        onChange(
            permissions.map(p => {
                if (p.resource !== resource) return p
                const has = p.actions.includes(action)
                return {
                    ...p,
                    actions: has ? p.actions.filter(a => a !== action) : [...p.actions, action],
                }
            })
        )
    }

    return (
        <div>
            <label className={labelClass}>Permissions</label>
            <div className="rounded overflow-hidden">
                <div className="flex items-center bg-pale px-4 py-2  text-text/50">
                    <span className="flex-1">Resource</span>
                    {ACTIONS.map(action => (
                        <span key={action} className="w-16 text-center capitalize">
                            {action}
                        </span>
                    ))}
                </div>
                {permissions.map(p => (
                    <div
                        key={p.resource}
                        className="flex items-center px-4 py-3 border-t border-text/10 "
                    >
                        <span className="flex-1">{p.resource}</span>
                        {ACTIONS.map(action => (
                            // <span key={action} className="w-16 flex justify-center">
                            //     <input
                            //         type="checkbox"
                            //         checked={p.actions.includes(action)}
                            //         onChange={() => toggle(p.resource, action)}
                            //     />
                            // </span>
                            <span key={action} className="w-16 flex justify-center">
                                <Checkbox checked={p.actions.includes(action)} onChange={() => toggle(p.resource, action)} />
                            </span>
                        ))}
                    </div>
                ))}
            </div>
        </div>
    )
}

const RoleFormModal = ({ open, onClose, onSubmit, initialValue, submitting = false }: RoleFormModalProps) => {
    const [form, setForm] = useState<RoleFormValues>(emptyForm)

    useEffect(() => {
        if (open) {
            setForm(
                initialValue
                    ? { name: initialValue.name, permissions: initialValue.permissions }
                    : emptyForm
            )
        }
    }, [open, initialValue])

    const mode: "create" | "edit" = initialValue ? "edit" : "create"
    const copy = MODE_COPY[mode]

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
                        onClick={() => onSubmit(form)}
                        disabled={submitting}
                        className="h-11 px-5 rounded bg-primary text-paper disabled:opacity-50"
                    >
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

                <TextField
                    label="Role name"
                    value={form.name}
                    onChange={name => setForm(prev => ({ ...prev, name }))}
                    placeholder="e.g. Customer Support"
                />

                <PermissionGrid
                    permissions={form.permissions}
                    onChange={permissions => setForm(prev => ({ ...prev, permissions }))}
                />
            </div>
        </Modal>
    )
}

export default RoleFormModal