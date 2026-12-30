import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { LockSimpleIcon, TrashIcon } from "@phosphor-icons/react"
import { DevStatus, platformApi } from "../../api/platform"
import Modal from "../../components/Modal"
import Switch from "../../components/Switch"
import { formatUGX } from "../../components/core"
import { notifyError, notifySuccess } from "../../utils/notify"

const PHRASE = "WIPE"

/**
 * Tools for testing. Opening the page asks for the password (or Google)
 * and so does the wipe; leaving the page locks it again. The API refuses
 * the wipe in live mode and once any live payment exists.
 */
const Development = () => {
    const qc = useQueryClient()
    const [status, setStatus] = useState<DevStatus | null>(null)
    const [asking, setAsking] = useState(false)
    const [phrase, setPhrase] = useState("")
    const [vouchers, setVouchers] = useState(false)

    const open = useMutation({
        mutationFn: platformApi.openDevelopment,
        onSuccess: setStatus,
        onError: (e: Error) => notifyError(e.message),
    })
    const wipe = useMutation({
        mutationFn: () => platformApi.wipeTestData({ phrase, vouchers }),
        onSuccess: s => {
            setStatus(s)
            setAsking(false)
            notifySuccess("Test data wiped")
            void qc.invalidateQueries()
        },
        onError: (e: Error) => notifyError(e.message),
    })

    if (!status) {
        return (
            <div className="flex flex-col items-start gap-4 max-w-xl">
                <div>
                    <h3 className="text-xl font-semibold">Development</h3>
                    <p className="text-sm text-text/40">Tools for testing payments. Confirm it's you to open them.</p>
                </div>
                <button onClick={() => open.mutate()} disabled={open.isPending} className="h-11 px-5 rounded-lg bg-primary text-paper flex items-center gap-2 disabled:opacity-60">
                    <LockSimpleIcon size={16} weight="fill" /> {open.isPending ? "Opening…" : "Unlock"}
                </button>
            </div>
        )
    }

    const rows: [string, string][] = [
        ["Payments", status.payments.toLocaleString()],
        ["Wallet transactions", status.transactions.toLocaleString()],
        ["Payouts and withdrawals", status.payouts.toLocaleString()],
        ["Business balances", formatUGX(status.balances)],
        ["Vouchers and sales (optional)", status.vouchers.toLocaleString()],
    ]

    return (
        <div className="flex flex-col gap-6 max-w-3xl">
            <div>
                <h3 className="text-xl font-semibold">Development</h3>
                <p className="text-sm text-text/40">Payments: {status.provider}, {status.environment} mode</p>
            </div>

            <section className="rounded-xl bg-pale p-5 flex flex-col gap-4">
                <div>
                    <p className="font-medium">Wipe test data</p>
                    <p className="text-sm text-text/60">
                        Clears the money records below and sets every business's balance to zero, so you can test from the start.
                        Accounts, businesses, routers, packages, settings and cash collections stay.
                    </p>
                </div>
                <div className="divide-y divide-text/5">
                    {rows.map(([k, v]) => (
                        <div key={k} className="flex items-center justify-between gap-4 py-2 text-sm">
                            <span className="text-text/60">{k}</span>
                            <span className="font-medium">{v}</span>
                        </div>
                    ))}
                </div>
                {status.reason && <p className="rounded-lg bg-orange-400/10 px-4 py-3 text-sm text-orange-400">{status.reason}</p>}
                <button
                    onClick={() => { setPhrase(""); setVouchers(false); setAsking(true) }}
                    disabled={!status.allowed}
                    className="self-start h-11 px-5 rounded-lg bg-danger text-paper flex items-center gap-2 disabled:opacity-40"
                >
                    <TrashIcon size={16} weight="fill" /> Wipe test data
                </button>
            </section>

            <Modal
                open={asking}
                onClose={wipe.isPending ? undefined : () => setAsking(false)}
                actions={
                    <>
                        <button onClick={() => setAsking(false)} disabled={wipe.isPending} className="bg-pale px-4 h-10 rounded-lg disabled:opacity-50">Cancel</button>
                        <button onClick={() => wipe.mutate()} disabled={phrase !== PHRASE || wipe.isPending} className="bg-danger text-paper px-4 h-10 rounded-lg disabled:opacity-50">
                            {wipe.isPending ? "Wiping…" : "Wipe now"}
                        </button>
                    </>
                }
            >
                <div className="flex flex-col gap-4">
                    <div>
                        <h3 className="text-lg font-semibold">Wipe test data?</h3>
                        <p className="text-sm text-text/60">This is for every business and can't be undone.</p>
                    </div>
                    <div className="flex items-center justify-between gap-4 rounded-lg bg-text/[0.03] px-4 py-3">
                        <div>
                            <p className="text-sm">Also delete all vouchers and sales</p>
                            <p className="text-xs text-text/50">Codes customers already have stop working.</p>
                        </div>
                        <Switch checked={vouchers} onChange={setVouchers} aria-label="Also delete all vouchers and sales" />
                    </div>
                    <label className="flex flex-col gap-1.5 text-sm">
                        <span className="text-text/60">Type {PHRASE} to confirm</span>
                        <input value={phrase} onChange={e => setPhrase(e.target.value)} autoComplete="off" className="h-11 rounded-lg bg-field px-4 outline-none" />
                    </label>
                </div>
            </Modal>
        </div>
    )
}

export default Development
