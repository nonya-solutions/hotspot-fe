import { useState, useEffect } from "react"
import { useRouterStore } from "../store/router"
import Modal from "../components/Modal"
import Dropdown from "../components/Dropdown"
import { Get } from "../api/index"

export interface SaleFormValues {
    voucherCode: string
    packageId: number
    channel: string
    payer: string
    payerName: string
    routerId?: number | null
}

export interface SaleFormModalProps {
    open: boolean
    onClose: () => void
    onSubmit: (values: SaleFormValues) => void
    submitting?: boolean
}

interface PackageOption {
    ID: number
    name: string
}

interface RouterOption {
    ID: number
    name: string
}

const labelClass = "text-sm text-text/60 mb-1 block"
const fieldWrapClass = "bg-pale rounded h-12 flex items-center w-full focus-within:ring-2 focus-within:ring-primary/30"
const bareInputClass = "bg-transparent outline-none w-full h-full px-4 text-sm"

const CHANNEL_OPTIONS = ["voucher_gateway", "mobile_money", "agent", "manual"] as const

const empty: SaleFormValues = {
    voucherCode: "",
    packageId: 0,
    channel: "manual",
    payer: "",
    payerName: "",
    routerId: null,
}

export default function SaleFormModal({ open, onClose, onSubmit, submitting = false }: SaleFormModalProps) {
    const [form, setForm] = useState<SaleFormValues>(empty)
    const [packages, setPackages] = useState<PackageOption[]>([])
    const [routers, setRouters] = useState<RouterOption[]>([])

    useEffect(() => {
        if (!open) return
        setForm(empty)
        Get<{ packages: PackageOption[] }>("packages").then(res => {
            if (res.status < 400) setPackages(res.data.packages ?? [])
        })
        Get<{ routers: { id: number; name: string }[] }>("router/list").then(res => {
            if (res.status < 400) setRouters((res.data.routers ?? []).map(r => ({ ID: r.id, name: r.name })))
        })
        // Default to the router selected in the header.
        setForm(f => ({ ...f, routerId: useRouterStore.getState().activeRouterId }))
    }, [open])

    const selectedPackageName = packages.find(p => p.ID === form.packageId)?.name ?? ""
    const selectedRouterName = routers.find(r => r.ID === form.routerId)?.name ?? ""

    const handleSubmit = () => {
        if (submitting) return
        if (!form.voucherCode && !form.packageId) return
        onSubmit(form)
    }

    return (
        <Modal
            open={open}
            onClose={onClose}
            position="right"
            actions={
                <div className="flex gap-3 justify-end w-full">
                    <button type="button" onClick={onClose} disabled={submitting} className="h-11 px-5 rounded border border-text/10 text-text/70 hover:bg-pale disabled:opacity-50">
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={handleSubmit}
                        disabled={submitting || (!form.voucherCode && !form.packageId)}
                        className="h-11 px-5 rounded bg-primary text-paper disabled:opacity-50"
                    >
                        {submitting ? "Recording…" : "Record Sale"}
                    </button>
                </div>
            }
        >
            <div className="flex flex-col gap-4 p-1">
                <div className="mb-2">
                    <h2 className="text-lg font-semibold">Record Sale</h2>
                    <p className="text-sm text-text/60">Sell a provisioned voucher</p>
                </div>

                <div>
                    <label className={labelClass}>Voucher code (or select package below)</label>
                    <div className={fieldWrapClass}>
                        <input
                            className={bareInputClass}
                            value={form.voucherCode}
                            onChange={e => setForm(f => ({ ...f, voucherCode: e.target.value }))}
                            placeholder="Enter voucher code"
                        />
                    </div>
                </div>

                <Dropdown
                    label="Package (if no code)"
                    value={selectedPackageName}
                    onChange={val => {
                        const match = packages.find(p => p.name === val)
                        setForm(f => ({ ...f, packageId: match?.ID ?? 0 }))
                    }}
                    options={packages.map(p => p.name)}
                    placeholder="Select package"
                />

                <Dropdown
                    label="Channel"
                    value={form.channel}
                    onChange={val => setForm(f => ({ ...f, channel: val }))}
                    options={[...CHANNEL_OPTIONS]}
                    placeholder="Select channel"
                />

                <div>
                    <label className={labelClass}>Payer phone (optional)</label>
                    <div className={fieldWrapClass}>
                        <input
                            className={bareInputClass}
                            value={form.payer}
                            onChange={e => setForm(f => ({ ...f, payer: e.target.value }))}
                            placeholder="+256..."
                        />
                    </div>
                </div>

                <div>
                    <label className={labelClass}>Payer name (optional)</label>
                    <div className={fieldWrapClass}>
                        <input
                            className={bareInputClass}
                            value={form.payerName}
                            onChange={e => setForm(f => ({ ...f, payerName: e.target.value }))}
                            placeholder="Full name"
                        />
                    </div>
                </div>

                {routers.length > 0 && (
                    <Dropdown
                        label="Provision on router (optional)"
                        value={selectedRouterName}
                        onChange={val => {
                            const match = routers.find(r => r.name === val)
                            setForm(f => ({ ...f, routerId: match?.ID ?? null }))
                        }}
                        options={routers.map(r => r.name)}
                        placeholder="Select router"
                    />
                )}
            </div>
        </Modal>
    )
}
