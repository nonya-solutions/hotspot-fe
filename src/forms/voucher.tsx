import { useState, useEffect } from "react"
import Modal from "../components/Modal"
import { Base } from "../components/core"
import Dropdown from "../components/Dropdown"
import { Get } from "../api/index"

export type VoucherFormat =
    | "ALPHANUMERIC_LOWER"
    | "ALPHANUMERIC_UPPER"
    | "NUMERIC"
    | "UPPERCASE"
    | "LOWERCASE"

export interface VoucherFormValues {
    packageId: number
    useCase: string
    packagePrice: string
    note: string
    format: VoucherFormat
    codeLength: number
    quantity: number
    agentId: number | null
}

export interface VoucherFormModalProps {
    open: boolean
    onClose: () => void
    onSubmit: (values: VoucherFormValues) => void
    initialValue?: (VoucherFormValues & Base) | null
    /** Disables the submit button and swaps its label while a request is in flight. */
    submitting?: boolean
}

interface PackageOption {
    ID: number
    name: string
    price?: string
}

interface PackageListResponse {
    packages: PackageOption[]
}

interface AgentOption {
    ID: number
    name: string
    email: string
    phone: string
    role: string
}

interface AgentListResponse {
    users: AgentOption[]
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
    create: { heading: "Generate Vouchers", description: "Create new access vouchers", submitLabel: "Generate" },
    edit: { heading: "Edit Voucher", description: "Modify existing voucher details", submitLabel: "Save changes" },
}

const USE_CASE_OPTIONS = ["Mobile Money Sale", "Direct Sale", "Promotional"] as const

// Order and labels here must match the "Voucher Format" dropdown in the UI
// exactly (see screenshot): Alphanumeric lowercase, Alphanumeric uppercase,
// Numbers only, Uppercase letters, Lowercase letters.
const VOUCHER_FORMAT_OPTIONS: { label: string; value: VoucherFormat }[] = [
    { label: "Alphanumeric lowercase (0-9a-z)", value: "ALPHANUMERIC_LOWER" },
    { label: "Alphanumeric uppercase (0-9A-Z)", value: "ALPHANUMERIC_UPPER" },
    { label: "Numbers only (0-9)", value: "NUMERIC" },
    { label: "Uppercase letters (A-Z)", value: "UPPERCASE" },
    { label: "Lowercase letters (a-z)", value: "LOWERCASE" },
]

const formatLabel = (value: VoucherFormat) =>
    VOUCHER_FORMAT_OPTIONS.find(o => o.value === value)?.label ?? ""

const formatFromLabel = (label: string): VoucherFormat =>
    VOUCHER_FORMAT_OPTIONS.find(o => o.label === label)?.value ?? "ALPHANUMERIC_LOWER"

const emptyForm: VoucherFormValues = {
    packageId: 0,
    packagePrice: "",
    useCase: "Mobile Money Sale",
    note: "N/A",
    format: "ALPHANUMERIC_LOWER",
    codeLength: 8,
    quantity: 10,
    agentId: null,
}

export default function VoucherFormModal({ open, onClose, onSubmit, initialValue, submitting = false }: VoucherFormModalProps) {
    const [form, setForm] = useState<VoucherFormValues>(emptyForm)
    const [packageOptions, setPackageOptions] = useState<PackageOption[]>([])
    const [loadingPackages, setLoadingPackages] = useState(false)
    const [agentOptions, setAgentOptions] = useState<AgentOption[]>([])
    const [loadingAgents, setLoadingAgents] = useState(false)

    const mode: "create" | "edit" = initialValue ? "edit" : "create"
    const copy = MODE_COPY[mode]

    useEffect(() => {
        if (!open) return

        setForm(initialValue ? {
            packageId: initialValue.packageId,
            useCase: initialValue.useCase,
            note: initialValue.note,
            format: initialValue.format,
            codeLength: initialValue.codeLength,
            quantity: initialValue.quantity,
            agentId: initialValue.agentId ?? null,
            packagePrice: initialValue.packagePrice
        } : emptyForm)

        setLoadingPackages(true)
        Get<PackageListResponse>("packages")
            .then(res => {
                if (res.status < 400) {
                    const pkgs = res.data.packages ?? []
                    setPackageOptions(pkgs)
                    setForm(prev => {
                        const match = pkgs.find(p => p.ID === prev.packageId)
                        if (!match) return prev
                        return { ...prev, packagePrice: match.price ?? prev.packagePrice }
                    })
                }
            })
            .finally(() => setLoadingPackages(false))

        setLoadingAgents(true)
        Get<AgentListResponse>("users")
            .then(res => {
                if (res.status < 400) {
                    setAgentOptions(res.data.users ?? [])
                }
            })
            .finally(() => setLoadingAgents(false))
    }, [open, initialValue])

    const selectedPackageName = packageOptions.find(p => p.ID === form.packageId)?.name ?? ""
    const selectedPackagePrice = packageOptions.find(p => p.ID === form.packageId)?.price ?? ""
    const selectedAgentName = agentOptions.find(a => a.ID === form.agentId)?.name ?? ""

    const handleSubmit = () => {
        if (submitting || !form.packageId) return
        onSubmit(form)
    }

    return (
        <Modal
            open={open}
            onClose={onClose}
            position="right"
            actions={
                <div className="flex gap-3 justify-end w-full">
                    <button type="button" onClick={onClose} disabled={submitting} className="h-11 px-5 rounded-lg text-text/70 hover:bg-pale disabled:opacity-50 bg-text/[0.04]">
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={handleSubmit}
                        disabled={submitting || !form.packageId}
                        className="h-11 px-5 rounded-lg bg-primary text-paper disabled:opacity-50"
                    >
                        {submitting ? "Saving…" : copy.submitLabel}
                    </button>
                </div>
            }
        >
            <div className="flex flex-col gap-4 p-1">
                <div className="mb-2">
                    <h2 className="text-lg font-semibold">{copy.heading}</h2>
                    <p className="text-sm text-text/60">{copy.description}</p>
                </div>

                <div>
                    <label className={labelClass}>Package</label>
                    <Dropdown
                        value={selectedPackageName}
                        onChange={(val) => {
                            const match = packageOptions.find(p => p.name === val)
                            setForm(prev => ({ ...prev, packageId: match?.ID ?? 0, packagePrice: match?.price ?? prev.packagePrice }))
                        }}
                        options={packageOptions.map(p => p.name)}
                        placeholder={loadingPackages ? "Loading packages…" : "Select package"}
                    />
                </div>
                {selectedPackagePrice && (
                    <p className="text-xs text-text/60">
                        Cost per voucher: {selectedPackagePrice}
                    </p>
                )}

                <Dropdown
                    label="use case"
                    value={form.useCase}
                    onChange={(val) => setForm({ ...form, useCase: val })}
                    options={USE_CASE_OPTIONS}
                    placeholder="Select use case"
                />

                <Dropdown
                    label="voucher format"
                    value={formatLabel(form.format)}
                    onChange={(val) => setForm({ ...form, format: formatFromLabel(val) })}
                    options={VOUCHER_FORMAT_OPTIONS.map(o => o.label)}
                    placeholder="Select voucher format"
                />

                <div className="w-full">
                    <label className={labelClass}>Voucher code length</label>
                    <div className={fieldWrapClass}>
                        <input
                            type="number"
                            min={form.format === "NUMERIC" ? 8 : 6}
                            max={32}
                            className={bareInputClass}
                            value={form.codeLength}
                            onChange={e => setForm({ ...form, codeLength: Math.min(32, Math.max(1, Number(e.target.value) || 1)) })}
                            placeholder="8"
                        />
                    </div>
                    {/* Mirrors VoucherFormat.MinCodeLength in the API: short codes can be guessed at the portal. */}
                    <p className="mt-1 text-xs text-text/60">
                        At least {form.format === "NUMERIC" ? 8 : 6} characters{form.format === "NUMERIC" ? " for number-only codes" : ""}, at most 32.
                    </p>
                </div>

                <div className="w-full">
                    <label className={labelClass}>Note</label>
                    <div className={fieldWrapClass}>
                        <input
                            className={bareInputClass}
                            value={form.note}
                            onChange={e => setForm({ ...form, note: e.target.value })}
                            placeholder="details about the vouchers"
                        />
                    </div>
                </div>

                <div className="w-full">
                    <label className={labelClass}>Number to generate</label>
                    <div className={fieldWrapClass}>
                        <input
                            type="number"
                            min={1}
                            className={bareInputClass}
                            value={form.quantity}
                            onChange={e => setForm({ ...form, quantity: Math.max(1, Number(e.target.value) || 1) })}
                            placeholder="10"
                        />
                    </div>
                </div>

                <Dropdown
                    label="attach agent (optional)"
                    value={selectedAgentName}
                    onChange={(val) => {
                        const match = agentOptions.find(a => a.name === val)
                        setForm(prev => ({ ...prev, agentId: match?.ID ?? null }))
                    }}
                    options={agentOptions.map(a => a.name)}
                    placeholder={loadingAgents ? "Loading agents…" : "Select agent"}
                />
            </div>
        </Modal>
    )
}