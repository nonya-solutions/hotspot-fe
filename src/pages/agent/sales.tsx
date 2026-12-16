import { useEffect, useMemo, useState } from "react"
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query"
import { CalendarCheckIcon, CoinsIcon, HandCoinsIcon, MagnifyingGlassIcon, ReceiptIcon, TicketIcon, WalletIcon } from "@phosphor-icons/react"
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { SoldVoucher, agentApi, agentKeys, money } from "../../api/agent"
import { useLive } from "../../live/stream"
import Modal from "../../components/Modal"
import StatCard from "../../components/StatCard"
import DatePicker from "../../components/DatePicker"
import { SkeletonChart, SkeletonList } from "../../components/Skeleton"
import { getCurrency } from "../../utils/currency"
import AgentExpenses from "./expenses"

const iso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
const daysAgo = (n: number) => {
    const d = new Date()
    d.setDate(d.getDate() - n)
    return iso(d)
}

const when = (s: string) => {
    const d = new Date(s)
    if (isNaN(d.getTime())) return ""
    const today = new Date().toDateString() === d.toDateString()
    return today
        ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        : d.toLocaleDateString([], { day: "numeric", month: "short" }) + " " + d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
}

const shortDay = (s: string) => {
    const [y, m, d] = s.split("-").map(Number)
    return new Date(y, m - 1, d).toLocaleDateString([], { day: "numeric", month: "short" })
}

/**
 * The agent's dashboard: only their own sales. A sale is recorded when a
 * customer first uses one of the vouchers the owner gave this agent;
 * agents cannot add sales by hand.
 */
const AgentSales = () => {
    const qc = useQueryClient()
    const [page, setPage] = useState(1)
    const [search, setSearch] = useState("")
    const [q, setQ] = useState("")
    const [from, setFrom] = useState(daysAgo(29))
    const [to, setTo] = useState(daysAgo(0))
    const [open, setOpen] = useState<SoldVoucher | null>(null)

    useEffect(() => {
        const t = setTimeout(() => { setQ(search.trim()); setPage(1) }, 300)
        return () => clearTimeout(t)
    }, [search])
    useEffect(() => setPage(1), [from, to])

    const query = { page, q, from, to }
    const sales = useQuery({
        queryKey: agentKeys.sales(query),
        queryFn: () => agentApi.sales(query),
        placeholderData: keepPreviousData,
    })

    // A voucher used right now shows up here straight away.
    useLive(["agent-sale", "agent-expense"], () => {
        qc.invalidateQueries({ queryKey: ["agent", "sales"] })
        qc.invalidateQueries({ queryKey: ["agent", "expenses"] })
    })

    const data = sales.data
    const pages = data ? Math.max(1, Math.ceil(data.total / (data.limit || 20))) : 1
    const cur = data?.currency || getCurrency()
    const loading = sales.isLoading
    const chart = useMemo(() => (data?.series ?? []).map(p => ({ ...p, label: shortDay(p.date) })), [data?.series])
    const rangeLabel = data ? `${shortDay(data.from)} – ${shortDay(data.to)}` : "Selected dates"

    return (
        <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div className="min-w-0">
                    <h3 className="text-xl font-semibold tracking-tight">My sales</h3>
                    <p className="text-sm text-text/45">A sale is counted when a customer first uses a voucher you were given.</p>
                </div>
                <DatePicker
                    start={from}
                    end={to}
                    setStart={v => setFrom(v || daysAgo(29))}
                    setEnd={v => setTo(v || daysAgo(0))}
                />
            </div>

            <div className="flex flex-wrap gap-3">
                <StatCard loading={loading} icon={<CoinsIcon size={18} weight="fill" />} label="Sold in this period" title={money(data?.rangeAmount ?? 0, cur)} caption={`${data?.rangeCount ?? 0} vouchers · ${rangeLabel}`} />
                <StatCard loading={loading} icon={<WalletIcon size={18} weight="fill" />} label="My expenses" title={money(data?.rangeExpenses ?? 0, cur)} caption={rangeLabel} />
                <StatCard loading={loading} icon={<HandCoinsIcon size={18} weight="fill" />} label="To hand over" title={money(data?.rangeNet ?? 0, cur)} caption="Sold minus expenses" />
                <StatCard loading={loading} icon={<CalendarCheckIcon size={18} weight="fill" />} label="Today" title={money(data?.todayAmount ?? 0, cur)} caption={`${data?.todayCount ?? 0} vouchers`} />
                <StatCard loading={loading} icon={<ReceiptIcon size={18} weight="fill" />} label="All time" title={money(data?.allAmount ?? 0, cur)} caption={`${data?.allCount ?? 0} vouchers`} />
                <StatCard loading={loading} icon={<TicketIcon size={18} weight="fill" />} label="Vouchers with you" title={String(data?.onHand ?? 0)} caption="Not used yet" />
            </div>

            <div className="rounded-xl p-4 bg-pale">
                <p className="text-sm font-medium mb-3">Sales by day</p>
                {loading ? <SkeletonChart height={224} /> : (data?.rangeCount ?? 0) === 0 ? (
                    <p className="h-56 flex items-center justify-center text-center text-sm text-text/40 px-6">No sales in this period.</p>
                ) : (
                    <ResponsiveContainer width="100%" height={224}>
                        <BarChart data={chart} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                            <XAxis dataKey="label" tick={{ fontSize: 11, fill: "currentColor" }} axisLine={{ stroke: "currentColor", strokeOpacity: 0.2 }} tickLine={false} minTickGap={16} />
                            <YAxis tick={{ fontSize: 11, fill: "currentColor" }} axisLine={{ stroke: "currentColor", strokeOpacity: 0.2 }} tickLine={false} width={44}
                                tickFormatter={(v: number) => new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 }).format(v)} />
                            <Tooltip
                                cursor={false}
                                contentStyle={{ background: "var(--color-overlay)", border: "none", borderRadius: 12, fontSize: 12 }}
                                formatter={(v, _n, item) => [`${money(Number(v), cur)} · ${(item?.payload as { count?: number })?.count ?? 0} vouchers`, "Sold"]}
                            />
                            <Bar dataKey="amount" fill="var(--chart-1)" maxBarSize={40} radius={[6, 6, 0, 0]} />
                        </BarChart>
                    </ResponsiveContainer>
                )}
            </div>

            <AgentExpenses from={from} to={to} cur={cur} />

            <div className="flex flex-col gap-3">
                <p className="text-sm font-medium">My sales</p>
                <label className="flex items-center gap-3 bg-field rounded-lg h-12 px-4 w-full lg:max-w-sm">
                    <MagnifyingGlassIcon size={18} className="text-text/40" />
                    <input
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        placeholder="Search code, phone or name"
                        className="bg-transparent outline-none flex-1 min-w-0 text-sm"
                    />
                </label>

                <div className="bg-pale rounded-xl divide-y divide-text/5 overflow-hidden">
                    {loading && <SkeletonList rows={5} className="p-5" />}
                    {!loading && (data?.items.length ?? 0) === 0 && (
                        <p className="p-5 text-sm text-text/50">{q ? "No sales match that search." : "No sales in this period yet."}</p>
                    )}
                    {data?.items.map(s => (
                        <button key={s.id} type="button" onClick={() => setOpen(s)} className="w-full flex items-center gap-4 px-4 py-3 text-left hover:bg-text/[0.03]">
                            <div className="min-w-0 flex-1">
                                <p className="font-mono font-semibold tracking-wider">{s.code}</p>
                                <p className="text-xs text-text/50 truncate">
                                    {s.package}
                                    {s.payerName || s.phone ? ` · ${s.payerName || s.phone}` : ""}
                                </p>
                            </div>
                            <div className="text-right shrink-0">
                                <p className="text-sm font-semibold">{money(s.price, s.currency || cur)}</p>
                                <p className="text-xs text-text/45">{when(s.soldAt)}</p>
                            </div>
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
            </div>

            <Modal open={Boolean(open)} onClose={() => setOpen(null)}>
                {open && (
                    <div className="flex flex-col gap-4">
                        <div>
                            <p className="text-xs text-text/45 mb-1">Voucher code</p>
                            <p className="font-mono text-3xl font-bold tracking-[0.12em] select-all">{open.code}</p>
                        </div>
                        <div className="bg-pale rounded-xl px-4 divide-y divide-text/5">
                            {[
                                ["Package", [open.package, open.duration].filter(Boolean).join(" · ")],
                                ["Amount", money(open.price, open.currency || cur)],
                                ["Sold", when(open.soldAt)],
                                ["Customer", open.payerName || open.phone],
                                ["Valid until", open.expiresOn],
                            ].map(([k, v]) => (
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

export default AgentSales
