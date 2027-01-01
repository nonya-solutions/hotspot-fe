import { useEffect, useState } from "react"
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query"
import { MagnifyingGlassIcon } from "@phosphor-icons/react"
import { AgentVoucher, VoucherState, agentApi, agentKeys, money } from "../../api/agent"
import { useLive } from "../../live/stream"
import CodeBox from "../../components/CodeBox"
import Modal from "../../components/Modal"
import { SkeletonRows } from "../../components/PageSkeletons"

// The same colours as the owner's vouchers page.
const STATES: Record<VoucherState, { label: string; cls: string }> = {
    unused: { label: "Unused", cls: "bg-sky-500/10 text-sky-500" },
    used: { label: "Used", cls: "bg-primary/10 text-primary" },
    expired: { label: "Expired", cls: "bg-amber-500/10 text-amber-500" },
    deactivated: { label: "Deactivated", cls: "bg-danger/10 text-danger" },
}

const Pill = ({ state }: { state: VoucherState }) => (
    <span className={`px-2.5 py-1 rounded-lg text-xs font-medium ${STATES[state].cls}`}>{STATES[state].label}</span>
)

/** Only the vouchers the owner attached to this agent. Nothing can be changed here. */
const AgentVouchers = () => {
    const qc = useQueryClient()
    const [page, setPage] = useState(1)
    const [state, setState] = useState<VoucherState | "">("")
    const [search, setSearch] = useState("")
    const [q, setQ] = useState("")
    const [open, setOpen] = useState<AgentVoucher | null>(null)

    useEffect(() => {
        const t = setTimeout(() => { setQ(search.trim()); setPage(1) }, 300)
        return () => clearTimeout(t)
    }, [search])

    const query = { page, q, state }
    const { data, isLoading, isError, error } = useQuery({
        queryKey: agentKeys.vouchers(query),
        queryFn: () => agentApi.vouchers(query),
        placeholderData: keepPreviousData,
    })
    useLive(["voucher", "agent-sale"], () => {
        qc.invalidateQueries({ queryKey: ["agent", "vouchers"] })
    })

    const pages = data ? Math.max(1, Math.ceil(data.total / (data.limit || 20))) : 1
    const tabs: { value: VoucherState | ""; label: string; count?: number }[] = [
        { value: "", label: "All", count: data?.all },
        { value: "unused", label: "Unused", count: data?.unused },
        { value: "used", label: "Used", count: data?.used },
        { value: "expired", label: "Expired", count: data?.expired },
        { value: "deactivated", label: "Deactivated", count: data?.deactivated },
    ]

    return (
        <div className="flex flex-col gap-5">
            <div>
                <h3 className="text-xl font-semibold tracking-tight">My vouchers</h3>
                <p className="text-sm text-text/45">The vouchers you were given to sell.</p>
            </div>

            <div className="flex gap-2 overflow-x-auto">
                {tabs.map(t => (
                    <button
                        key={t.value}
                        type="button"
                        aria-pressed={state === t.value}
                        onClick={() => { setState(t.value); setPage(1) }}
                        className={`h-10 px-4 rounded-lg text-sm whitespace-nowrap ${state === t.value ? "bg-primary text-paper" : "bg-pale text-text/70"}`}
                    >
                        {t.label}{t.count !== undefined && ` (${t.count.toLocaleString()})`}
                    </button>
                ))}
            </div>

            <label className="flex items-center gap-3 bg-field rounded-lg h-12 px-4 w-full lg:max-w-sm">
                <MagnifyingGlassIcon size={18} className="text-text/40" />
                <input
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    placeholder="Search code, note or customer"
                    className="bg-transparent outline-none flex-1 min-w-0 text-sm"
                />
            </label>

            {isError && <p className="rounded-lg bg-danger/10 px-4 py-3 text-sm text-danger">{(error as Error).message}</p>}

            <div className="bg-pale rounded-xl divide-y divide-text/5 overflow-hidden">
                {isLoading && <SkeletonRows rows={6} end="pill" />}
                {data && data.items.length === 0 && (
                    <p className="p-5 text-sm text-text/50">{q || state ? "No vouchers match." : "You haven't been given any vouchers yet."}</p>
                )}
                {data?.items.map(v => (
                    <button key={v.id} type="button" onClick={() => setOpen(v)} className="w-full flex items-center gap-4 px-4 py-3 text-left hover:bg-text/[0.03]">
                        <div className="min-w-0 flex-1">
                            <p className="font-mono font-semibold tracking-wider truncate">{v.code}</p>
                            <p className="text-xs text-text/50 truncate">{[v.package, v.duration, money(v.price, v.currency || undefined)].filter(Boolean).join(" · ")}</p>
                        </div>
                        <Pill state={v.state} />
                    </button>
                ))}
            </div>

            {pages > 1 && (
                <div className="flex items-center justify-between">
                    <button type="button" disabled={page <= 1} onClick={() => setPage(p => p - 1)} className="h-10 px-4 rounded-lg bg-pale disabled:opacity-40">
                        Previous
                    </button>
                    <span className="text-sm text-text/50">Page {page} of {pages}</span>
                    <button type="button" disabled={page >= pages} onClick={() => setPage(p => p + 1)} className="h-10 px-4 rounded-lg bg-pale disabled:opacity-40">
                        Next
                    </button>
                </div>
            )}

            <Modal open={Boolean(open)} onClose={() => setOpen(null)}>
                {open && (
                    <div className="flex flex-col gap-4">
                        <CodeBox label="Voucher code" code={open.code} />
                        <div className="bg-pale rounded-xl px-4 divide-y divide-text/5">
                            {([
                                ["Status", <Pill state={open.state} />],
                                ["Package", [open.package, open.duration, open.data].filter(Boolean).join(" · ")],
                                ["Price", money(open.price, open.currency || undefined)],
                                ["Batch note", open.note],
                                ["First used", open.firstLogin || "Not yet"],
                                ["Customer", open.payerName || open.phone],
                                ["Expires", open.expiresOn || "Starts at first login"],
                            ] as const).map(([k, v]) => (
                                <div key={k} className="flex justify-between gap-4 py-2.5 text-sm">
                                    <span className="text-text/50">{k}</span>
                                    <span className="text-right truncate">{v || "—"}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </Modal>
        </div>
    )
}

export default AgentVouchers
