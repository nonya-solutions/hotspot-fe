import { useState } from "react"
import { Link } from "react-router"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { LockSimpleIcon, TrashIcon } from "@phosphor-icons/react"
import { DevStatus, platformApi } from "../../api/platform"
import Modal from "../../components/Modal"
import Switch from "../../components/Switch"
import { formatUGX } from "../../components/core"
import { notifyError, notifySuccess } from "../../utils/notify"

const PHRASE = "WIPE"
const RESET_PHRASE = "RESET"

/** Removes everything but the super admins and the platform's own settings. Works in live mode too. */
const ResetApp = ({ status, onDone }: { status: DevStatus; onDone: () => void }) => {
    const qc = useQueryClient()
    const [asking, setAsking] = useState(false)
    const [phrase, setPhrase] = useState("")
    const [withoutBackup, setWithoutBackup] = useState(false)
    const { reset } = status

    const run = useMutation({
        mutationFn: () => platformApi.resetApp({ phrase, withoutBackup }),
        onSuccess: () => {
            setAsking(false)
            notifySuccess("The app has been reset")
            void qc.invalidateQueries()
            onDone()
        },
        onError: (e: Error) => notifyError(e.message),
    })

    const rows: [string, string][] = [
        ["Businesses and team accounts", reset.accounts.toLocaleString()],
        ["Routers", reset.routers.toLocaleString()],
        ["Vouchers and sales", reset.vouchers.toLocaleString()],
        ["Payments", status.payments.toLocaleString()],
        ["Paid with real money", reset.livePayments.toLocaleString()],
        ["Unfinished payments and payouts", (reset.unfinished ?? 0).toLocaleString()],
        ["Business balances", formatUGX(status.balances)],
    ]

    return (
        <section className="rounded-xl bg-pale p-5 flex flex-col gap-4">
            <div>
                <p className="font-medium">Reset the app</p>
                <p className="text-sm text-text/60">
                    Deletes everything below for good, plus packages, team records, messages and support requests.
                    Super admins ({reset.superAdmins}), Server settings, SMS providers and Platform policy stay.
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
            {!reset.backedUp && (
                <p className="rounded-lg bg-orange-400/10 px-4 py-3 text-sm text-orange-400">
                    No backup was emailed in the last hour. Send one from <Link to="/super/testing" className="underline">Testing</Link> first, then open this page again.
                </p>
            )}
            <button
                onClick={() => { setPhrase(""); setWithoutBackup(false); setAsking(true) }}
                className="self-start h-11 px-5 rounded-lg bg-danger text-paper flex items-center gap-2"
            >
                <TrashIcon size={16} weight="fill" /> Reset the app
            </button>

            <Modal
                open={asking}
                onClose={run.isPending ? undefined : () => setAsking(false)}
                actions={
                    <>
                        <button onClick={() => setAsking(false)} disabled={run.isPending} className="bg-pale px-4 h-10 rounded-lg disabled:opacity-50">Cancel</button>
                        <button
                            onClick={() => run.mutate()}
                            disabled={phrase !== RESET_PHRASE || (!reset.backedUp && !withoutBackup) || run.isPending}
                            className="bg-danger text-paper px-4 h-10 rounded-lg disabled:opacity-50"
                        >
                            {run.isPending ? "Resetting…" : "Delete everything"}
                        </button>
                    </>
                }
            >
                <div className="flex flex-col gap-4">
                    <div>
                        <h3 className="text-lg font-semibold">Delete everything?</h3>
                        <p className="text-sm text-text/60">
                            {reset.accounts.toLocaleString()} accounts and {reset.routers.toLocaleString()} routers will be removed.
                            Vouchers stop working, and routers must be set up again. This can't be undone.
                        </p>
                    </div>
                    {status.balances > 0 && (
                        <p className="rounded-lg bg-orange-400/10 px-4 py-3 text-sm text-orange-400">
                            Businesses still have {formatUGX(status.balances)} in their wallets. The record of it will be lost.
                        </p>
                    )}
                    {reset.unfinished > 0 && (
                        <p className="rounded-lg bg-orange-400/10 px-4 py-3 text-sm text-orange-400">
                            {reset.unfinished.toLocaleString()} unfinished payments or payouts will be ignored. Check the payment provider's dashboard for how they ended.
                        </p>
                    )}
                    {!reset.backedUp && (
                        <div className="flex items-center justify-between gap-4 rounded-lg bg-text/[0.03] px-4 py-3">
                            <div>
                                <p className="text-sm">Go ahead without a backup</p>
                                <p className="text-xs text-text/50">Nothing can be brought back afterwards.</p>
                            </div>
                            <Switch checked={withoutBackup} onChange={setWithoutBackup} aria-label="Go ahead without a backup" />
                        </div>
                    )}
                    <label className="flex flex-col gap-1.5 text-sm">
                        <span className="text-text/60">Type {RESET_PHRASE} to confirm</span>
                        <input value={phrase} onChange={e => setPhrase(e.target.value)} autoComplete="off" className="h-11 rounded-lg bg-field px-4 outline-none" />
                    </label>
                </div>
            </Modal>
        </section>
    )
}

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
                    <p className="text-sm text-text/40">Test payments, or reset the whole app. Confirm it's you to open them.</p>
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

            <ResetApp status={status} onDone={() => setStatus(null)} />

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
