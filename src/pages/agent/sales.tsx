import { useEffect, useState } from "react"
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query"
import { MagnifyingGlassIcon } from "@phosphor-icons/react"
import { SoldVoucher, agentApi, agentKeys, money } from "../../api/agent"
import { useLive } from "../../live/stream"
import Modal from "../../components/Modal"
import VoucherResult from "./VoucherResult"
import { getCurrency } from "../../utils/currency"
import { SkeletonList } from "../../components/Skeleton"

const when = (iso: string) => {
    const d = new Date(iso)
    if (isNaN(d.getTime())) return ""
    const today = new Date().toDateString() === d.toDateString()
    return today
        ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        : d.toLocaleDateString([], { day: "numeric", month: "short" }) + " " + d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
}

/** The agent's own sales: totals, search, and re-sharing a code. */
const AgentSales = () => {
    const qc = useQueryClient()
    const [page, setPage] = useState(1)
    const [search, setSearch] = useState("")
    const [q, setQ] = useState("")
    const [open, setOpen] = useState<SoldVoucher | null>(null)

    useEffect(() => {
        const t = setTimeout(() => { setQ(search.trim()); setPage(1) }, 300)
        return () => clearTimeout(t)
    }, [search])

    const sales = useQuery({
        queryKey: agentKeys.sales(page, q),
        queryFn: () => agentApi.sales(page, q),
        placeholderData: keepPreviousData,
    })
    const me = useQuery({ queryKey: agentKeys.me, queryFn: agentApi.me, staleTime: 5 * 60_000 })

    // A sale from another device (or tab) shows up here straight away.
    useLive(["agent-sale"], () => qc.invalidateQueries({ queryKey: ["agent", "sales"] }))

    const data = sales.data
    const pages = data ? Math.max(1, Math.ceil(data.total / (data.limit || 20))) : 1
    const cur = getCurrency()

    return (
        <div className="flex flex-col gap-5">
            <div>
                <h2 className="text-xl font-semibold">My sales</h2>
                <p className="text-sm text-text/50">Everything you've sold. Tap a sale to share the code again.</p>
            </div>

            <div className="grid grid-cols-2 gap-3">
                <div className="bg-paper rounded-xl p-4">
                    <p className="text-xs text-text/45">Today</p>
                    <p className="text-xl font-bold mt-1">{money(data?.todayAmount ?? 0, cur)}</p>
                    <p className="text-xs text-text/50">{data?.todayCount ?? 0} vouchers</p>
                </div>
                <div className="bg-paper rounded-xl p-4">
                    <p className="text-xs text-text/45">All time</p>
                    <p className="text-xl font-bold mt-1">{money(data?.allAmount ?? 0, cur)}</p>
                    <p className="text-xs text-text/50">{data?.allCount ?? 0} vouchers</p>
                </div>
            </div>

            <label className="flex items-center gap-3 bg-field rounded-lg h-12 px-4">
                <MagnifyingGlassIcon size={18} className="text-text/40" />
                <input
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    placeholder="Search code, phone or name"
                    className="bg-transparent outline-none flex-1 min-w-0"
                />
            </label>

            <div className="bg-paper rounded-xl divide-y divide-text/5">
                {sales.isLoading && <SkeletonList rows={5} className="p-5" />}
                {!sales.isLoading && (data?.items.length ?? 0) === 0 && (
                    <p className="p-5 text-sm text-text/50">{q ? "No sales match that search." : "No sales yet. Your first one will show up here."}</p>
                )}
                {data?.items.map(s => (
                    <button key={s.id} type="button" onClick={() => setOpen(s)} className="w-full flex items-center gap-4 px-4 py-3 text-left hover:bg-text/[0.02]">
                        <div className="min-w-0 flex-1">
                            <p className="font-mono font-semibold tracking-wider">{s.code}</p>
                            <p className="text-xs text-text/50 truncate">
                                {s.package}
                                {s.payerName || s.phone ? ` · ${s.payerName || s.phone}` : ""}
                            </p>
                        </div>
                        <div className="text-right shrink-0">
                            <p className="text-sm font-semibold">{money(s.price, cur)}</p>
                            <p className="text-xs text-text/45">{when(s.soldAt)}</p>
                        </div>
                    </button>
                ))}
            </div>

            {pages > 1 && (
                <div className="flex items-center justify-between">
                    <button type="button" disabled={page <= 1} onClick={() => setPage(p => p - 1)} className="h-10 px-4 rounded-lg bg-paper disabled:opacity-40">
                        Previous
                    </button>
                    <span className="text-sm text-text/50">Page {page} of {pages}</span>
                    <button type="button" disabled={page >= pages} onClick={() => setPage(p => p + 1)} className="h-10 px-4 rounded-lg bg-paper disabled:opacity-40">
                        Next
                    </button>
                </div>
            )}

            <Modal open={Boolean(open)} onClose={() => setOpen(null)}>
                {open && <VoucherResult voucher={open} business={me.data?.business} />}
            </Modal>
        </div>
    )
}

export default AgentSales
