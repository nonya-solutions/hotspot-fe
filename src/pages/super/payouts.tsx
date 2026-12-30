import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { formatPhoneNumber } from "react-phone-number-input"
import Modal from "../../components/Modal"
import BankLogo, { NETWORKS, networkForPhone } from "../../components/BankLogo"
import { SkeletonList, SkeletonTable } from "../../components/Skeleton"
import { formatUGX } from "../../components/core"
import { platformApi, platformKeys, type Payout } from "../../api/platform"
import { notifyError, notifySuccess } from "../../utils/notify"

const FILTERS = [
    { value: "pending", label: "Awaiting approval" },
    { value: "", label: "All" },
    { value: "processing", label: "Sending" },
    { value: "success", label: "Paid" },
    { value: "failed", label: "Rejected / failed" },
]

const statusStyle: Record<string, string> = {
    pending: "bg-orange-400/10 text-orange-400",
    processing: "bg-sky-400/10 text-sky-400",
    success: "bg-primary/10 text-primary",
    failed: "bg-danger/10 text-danger",
}
const statusLabel: Record<string, string> = { pending: "Pending", processing: "Sending", success: "Paid", failed: "Rejected / failed" }

const DestLogo = ({ p, size = 28 }: { p: Payout; size?: number }) =>
    p.destinationType === "Bank Transfer"
        ? <BankLogo name={p.bankName} size={size} />
        : <BankLogo institution={networkForPhone(p.phoneAccount) ?? NETWORKS[0]} size={size} />

const destination = (p: Payout) =>
    p.destinationType === "Mobile Money"
        ? formatPhoneNumber(p.phoneAccount) || p.phoneAccount
        : `${p.bankName} · ••••${p.phoneAccount.slice(-4)}`

const Payouts = () => {
    const qc = useQueryClient()
    const [status, setStatus] = useState("pending")
    const { data, isLoading } = useQuery({ queryKey: platformKeys.payouts(status), queryFn: () => platformApi.payouts(status) })
    const [deciding, setDeciding] = useState<{ payout: Payout; to: "success" | "failed" } | null>(null)

    const decide = useMutation({
        mutationFn: () => platformApi.decidePayout(deciding!.payout.id, deciding!.to),
        onSuccess: () => {
            notifySuccess(deciding!.to === "success" ? "Payout approved" : "Payout rejected and refunded")
            setDeciding(null)
            qc.invalidateQueries({ queryKey: ["platform"] })
        },
        onError: (e: Error) => notifyError(e.message),
    })

    const rows = data ?? []

    return (
        <div className="flex flex-col gap-6">
            <div>
                <h3 className="text-xl font-semibold">Payouts</h3>
                <p className="text-sm text-text/40">Approve tenant withdrawals, or reject them to refund the wallet</p>
            </div>

            <div className="flex flex-wrap gap-2">
                {FILTERS.map(f => (
                    <button
                        key={f.value}
                        onClick={() => setStatus(f.value)}
                        className={`h-9 px-3 rounded-lg text-sm ${status === f.value ? "bg-primary/10 text-primary" : "text-text/70 hover:bg-pale bg-text/[0.04]"}`}
                    >
                        {f.label}
                    </button>
                ))}
            </div>


            {/* Mobile: cards */}
            <div className="md:hidden flex flex-col gap-3">
                {isLoading && <SkeletonList rows={4} />}
                {!isLoading && rows.length === 0 && <p className="py-8 text-center text-sm text-text/40">Nothing here</p>}
                {rows.map(p => (
                    <div key={p.id} className="rounded-xl p-4 flex flex-col gap-3 bg-pale">
                        <div className="flex items-start gap-3">
                            <DestLogo p={p} size={36} />
                            <div className="flex-1 min-w-0">
                                <p className="font-medium truncate">{destination(p)}</p>
                                <p className="text-xs text-text/50 truncate">{(p.platform ? "Platform wallet" : p.tenantName) || `#${p.tenantId}`} · {p.reason}</p>
                            </div>
                            <span className={`rounded-lg px-2.5 py-0.5 text-xs font-medium whitespace-nowrap bg-text/[0.04] ${statusStyle[p.status]}`}>{statusLabel[p.status] ?? p.status}</span>
                        </div>
                        <div className="flex items-end justify-between gap-3">
                            <div>
                                <p className="text-lg font-semibold">{formatUGX(p.amount)}</p>
                                <p className="text-xs text-text/40">Fee {formatUGX(p.charges)} · {new Date(p.createdAt).toLocaleDateString()}</p>
                            </div>
                            {p.status === "pending" && (
                                <div className="flex gap-2">
                                    <button onClick={() => setDeciding({ payout: p, to: "failed" })} className="h-9 px-3 rounded-lg bg-danger/10 text-danger text-sm">Reject</button>
                                    <button onClick={() => setDeciding({ payout: p, to: "success" })} className="h-9 px-3 rounded-lg bg-primary text-paper text-sm">Approve</button>
                                </div>
                            )}
                        </div>
                    </div>
                ))}
            </div>

            <div className="hidden md:block rounded-xl overflow-x-auto bg-pale">
                <table className="w-full text-sm">
                    <thead className="text-left text-xs text-text/40">
                        <tr>
                            <th className="px-4 py-2 font-medium">Requested</th>
                            <th className="px-4 py-2 font-medium">Tenant</th>
                            <th className="px-4 py-2 font-medium">Destination</th>
                            <th className="px-4 py-2 font-medium">Amount</th>
                            <th className="px-4 py-2 font-medium">Fee</th>
                            <th className="px-4 py-2 font-medium">Status</th>
                            <th className="px-4 py-2 font-medium" />
                        </tr>
                    </thead>
                    <tbody>
                        {isLoading && <tr><td colSpan={7} className="p-2"><SkeletonTable rows={5} cols={6} /></td></tr>}
                        {!isLoading && rows.length === 0 && (
                            <tr><td colSpan={7} className="px-4 py-8 text-center text-text/40">Nothing here</td></tr>
                        )}
                        {rows.map(p => (
                            <tr key={p.id} className="transition-colors hover:bg-text/[0.04]">
                                <td className="px-4 py-3 whitespace-nowrap text-text/60">{new Date(p.createdAt).toLocaleString()}</td>
                                <td className="px-4 py-3 whitespace-nowrap">{p.platform ? "Platform wallet" : p.tenantName || `#${p.tenantId}`}</td>
                                <td className="px-4 py-3 whitespace-nowrap">
                                    <div className="flex items-center gap-2.5">
                                        <DestLogo p={p} />
                                        <div>
                                            <p>{destination(p)}</p>
                                            <p className="text-xs text-text/40">{p.destinationType} · {p.reason}</p>
                                        </div>
                                    </div>
                                </td>
                                <td className="px-4 py-3 whitespace-nowrap font-medium">{formatUGX(p.amount)}</td>
                                <td className="px-4 py-3 whitespace-nowrap text-text/60">{formatUGX(p.charges)}</td>
                                <td className="px-4 py-3">
                                    <span className={`rounded-lg px-2.5 py-0.5 text-xs font-medium bg-text/[0.04] ${statusStyle[p.status]}`}>{statusLabel[p.status] ?? p.status}</span>
                                </td>
                                <td className="px-4 py-3">
                                    {p.status === "pending" && (
                                        <div className="flex gap-2 justify-end">
                                            <button onClick={() => setDeciding({ payout: p, to: "failed" })} className="h-8 px-3 rounded-lg bg-danger/10 text-danger text-xs">Reject</button>
                                            <button onClick={() => setDeciding({ payout: p, to: "success" })} className="h-8 px-3 rounded-lg bg-primary text-paper text-xs">Approve</button>
                                        </div>
                                    )}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <Modal
                open={deciding !== null}
                onClose={() => setDeciding(null)}
                actions={
                    <>
                        <button onClick={() => setDeciding(null)} className="bg-pale px-4 h-10 rounded-lg">Cancel</button>
                        <button
                            onClick={() => decide.mutate()}
                            disabled={decide.isPending}
                            className={`px-4 h-10 rounded-lg text-paper disabled:opacity-60 ${deciding?.to === "failed" ? "bg-danger" : "bg-primary"}`}
                        >
                            {decide.isPending ? "Saving…" : deciding?.to === "failed" ? "Reject and refund" : "Approve payout"}
                        </button>
                    </>
                }
            >
                {deciding && (
                    <>
                        <h3 className="text-lg font-semibold mb-2">
                            {deciding.to === "success" ? "Approve" : "Reject"} {formatUGX(deciding.payout.amount)} to {destination(deciding.payout)}?
                        </h3>
                        <p className="text-sm text-text/60">
                            {deciding.to === "success"
                                ? "Sends the money now, so don't also pay it by hand."
                                : `Refunds ${formatUGX(deciding.payout.amount + deciding.payout.charges)} (amount + fee) to ${deciding.payout.platform ? "the platform" : deciding.payout.tenantName || "the tenant"}'s wallet.`}
                        </p>
                    </>
                )}
            </Modal>
        </div>
    )
}

export default Payouts
