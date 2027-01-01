import { useEffect, useState } from "react"
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { CaretLeftIcon, CaretRightIcon, CheckCircleIcon, CoinsIcon, HandCoinsIcon, HourglassIcon, TicketIcon } from "@phosphor-icons/react"
import { AgentCollection, CollectionRecord, MANAGER_ROLE, SoldVoucher, collectionKeys, collectionsApi, money } from "../../api/agent"
import { useLive } from "../../live/stream"
import { useAuthStore } from "../../store/auth"
import Avatar from "../../components/Avatar"
import Person from "../../components/Person"
import DatePicker from "../../components/DatePicker"
import Modal from "../../components/Modal"
import MoneyField from "../../components/MoneyField"
import SearchField from "../../components/SearchField"
import StatCard from "../../components/StatCard"
import { SkeletonRows } from "../../components/PageSkeletons"
import { getCurrency } from "../../utils/currency"
import { notifySuccess } from "../../utils/notify"
import { matches } from "../../utils/search"
import { photoUrl } from "../../utils/photo"

/** A manager sells too, but someone else records the cash they hand over. */
const useIsOwnRow = () => {
    const user = useAuthStore(s => s.user)
    return (a: AgentCollection) => user?.role === MANAGER_ROLE && user.ID === a.agentId
}

const dayLabel = (s: string) => {
    const [y, m, d] = s.split("-").map(Number)
    return new Date(y, m - 1, d).toLocaleDateString([], { day: "numeric", month: "short" })
}

const iso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
const daysAgo = (n: number) => {
    const d = new Date()
    d.setDate(d.getDate() - n)
    return iso(d)
}

const periodLabel = (from: string, to: string) => (from === to ? dayLabel(from) : `${dayLabel(from)} – ${dayLabel(to)}`)

/**
 * Record cash received from an agent: how much, for which days, and a
 * note. The amount starts at what the agent still owes for the period.
 */
const RecordForm = ({ agent, from, to, cur, onDone, onCancel }: {
    agent: AgentCollection
    from: string
    to: string
    cur: string
    onDone: () => void
    onCancel: () => void
}) => {
    const qc = useQueryClient()
    const [pFrom, setPFrom] = useState(from)
    const [pTo, setPTo] = useState(to)
    const [amount, setAmount] = useState("")
    const [touched, setTouched] = useState(false)
    const [note, setNote] = useState("")

    // What the agent owes for the chosen period (same query as the page when the period matches).
    const period = { from: pFrom, to: pTo }
    const owed = useQuery({ queryKey: collectionKeys.list(period), queryFn: () => collectionsApi.list(period), placeholderData: keepPreviousData })
    const row = owed.data?.agents.find(a => a.agentId === agent.agentId)
    const outstanding = row?.outstanding ?? 0
    useEffect(() => {
        if (!touched) setAmount(outstanding > 0 ? String(outstanding) : "")
    }, [outstanding, touched])

    const save = useMutation({
        mutationFn: () => collectionsApi.record(agent.agentId, { amount: Number(amount), from: pFrom, to: pTo, note: note.trim() }),
        onSuccess: () => {
            notifySuccess(`Recorded ${money(Number(amount), cur)} from ${agent.name || "the agent"}`)
            qc.invalidateQueries({ queryKey: ["collections"] })
            onDone()
        },
    })
    const n = Number(amount)
    // Never more than is owed (the API refuses it too).
    const over = Boolean(row) && n > 0 && n > outstanding
    const nothingOwed = Boolean(row) && outstanding <= 0
    const canSave = n > 0 && Boolean(row) && !over && !owed.isFetching

    return (
        <form
            className="flex flex-col gap-4 rounded-xl bg-pale/60 p-4 ring-1 ring-text/10"
            onSubmit={e => { e.preventDefault(); if (canSave) save.mutate() }}
        >
            <div className="flex items-center gap-2">
                <HandCoinsIcon size={18} weight="fill" className="text-primary" />
                <p className="font-medium">Record cash received</p>
            </div>
            <div className="flex flex-col gap-1">
                <span className="text-sm text-text/75">For the period</span>
                <DatePicker start={pFrom} end={pTo} setStart={v => setPFrom(v || from)} setEnd={v => setPTo(v || pFrom)} />
            </div>
            {row && (
                <div className="grid grid-cols-3 gap-2 text-center">
                    {[
                        ["Sold", row.expected],
                        ["Already collected", row.collected],
                        ["Still owed", row.outstanding],
                    ].map(([k, v]) => (
                        <div key={k as string} className="rounded-lg bg-text/[0.07] px-2 py-2">
                            <p className="text-xs text-text/75">{k}</p>
                            <p className={`text-sm font-semibold tabular-nums ${k === "Still owed" && (v as number) <= 0 ? "text-primary" : ""}`}>
                                {k === "Still owed" && (v as number) <= 0
                                    ? (v as number) < 0 ? `Overpaid ${money(-(v as number), cur)}` : "Settled"
                                    : money(v as number, cur)}
                            </p>
                        </div>
                    ))}
                </div>
            )}
            <div className="flex flex-col gap-1">
                <span className="text-sm text-text/75">Amount received</span>
                <MoneyField value={amount} currency={cur} onChange={v => { setTouched(true); setAmount(v) }} />
            </div>
            {nothingOwed ? (
                <p className="-mt-2 text-xs text-danger">Nothing is owed for this period: it has all been collected.</p>
            ) : over ? (
                <p className="-mt-2 flex flex-wrap items-center gap-x-2 text-xs text-danger">
                    You can collect at most {money(outstanding, cur)} for this period.
                    <button type="button" onClick={() => { setTouched(true); setAmount(String(outstanding)) }} className="font-medium underline underline-offset-2">Use {money(outstanding, cur)}</button>
                </p>
            ) : null}
            <label className="flex flex-col gap-1">
                <span className="text-sm text-text/75">Note (optional)</span>
                <input value={note} maxLength={200} onChange={e => setNote(e.target.value)} placeholder="e.g. Collected at Kireka stage"
                    className="bg-field rounded-lg h-12 px-4 placeholder:text-text/70 outline-none focus:ring-2 focus:ring-primary/30" />
            </label>
            <div className="flex gap-2 justify-end">
                <button type="button" onClick={onCancel} className="h-11 px-4 rounded-lg bg-text/10 hover:bg-text/15">Cancel</button>
                <button type="submit" disabled={!canSave || save.isPending} className="h-11 px-5 rounded-lg bg-primary text-paper font-semibold disabled:opacity-50">
                    {save.isPending ? "Saving…" : `Record ${n > 0 ? money(n, cur) : ""}`}
                </button>
            </div>
        </form>
    )
}

/** One collection record (final: collections can't be removed). */
const RecordRow = ({ r, cur }: { r: CollectionRecord; cur: string }) => (
    <div className="flex items-center gap-4 px-4 py-3">
        <span className="h-9 w-9 shrink-0 flex items-center justify-center rounded-full bg-primary/10 text-primary">
            <CheckCircleIcon size={18} weight="fill" />
        </span>
        <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">{periodLabel(r.from, r.to)}</p>
            <p className="text-xs text-text/70 truncate">
                by {r.collectorName || "—"} · {new Date(r.createdAt).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                {r.note ? ` · ${r.note}` : ""}
            </p>
        </div>
        <p className="text-sm font-semibold shrink-0">{money(r.amount, r.currency || cur)}</p>
    </div>
)

/** One sale (voucher used by a customer) behind the agent's takings. */
const SaleRow = ({ v, cur }: { v: SoldVoucher; cur: string }) => {
    const when = v.soldAt ? new Date(v.soldAt) : null
    const customer = [v.payerName, v.phone].filter(Boolean).join(" · ")
    return (
        <div className="flex items-center gap-3 px-4 py-3">
            <span className="h-9 w-9 shrink-0 flex items-center justify-center rounded-full bg-text/[0.06] text-text/60">
                <TicketIcon size={16} weight="fill" />
            </span>
            <div className="min-w-0 flex-1">
                <p className="text-sm">
                    <span className="font-mono font-medium">{v.code}</span>
                    <span className="text-text/70"> · {v.package || "Package"}{v.duration ? ` (${v.duration.toLowerCase()})` : ""}</span>
                </p>
                <p className="text-xs text-text/70 truncate">
                    {when ? when.toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—"}
                    {customer ? ` · ${customer}` : ""}
                </p>
            </div>
            <p className="text-sm font-semibold shrink-0 tabular-nums">{money(v.price, v.currency || cur)}</p>
        </div>
    )
}

/** Every transaction behind what the agent owes, 50 a page. */
const AgentSales = ({ agent, from, to, cur }: { agent: AgentCollection; from: string; to: string; cur: string }) => {
    const [page, setPage] = useState(1)
    const [search, setSearch] = useState("")
    const [q, setQ] = useState("")
    useEffect(() => {
        const t = setTimeout(() => { setQ(search.trim()); setPage(1) }, 300)
        return () => clearTimeout(t)
    }, [search])
    const range = { from, to }
    const sales = useQuery({
        queryKey: collectionKeys.sales(agent.agentId, range, page, q),
        queryFn: () => collectionsApi.sales(agent.agentId, range, page, q),
        placeholderData: keepPreviousData,
    })
    const d = sales.data
    const pages = d ? Math.max(1, Math.ceil(d.count / (d.limit || 50))) : 1
    return (
        <div className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-3">
                <p className="text-sm font-medium">Sales in this period</p>
                {d && <p className="text-xs text-text/70">{d.count} {d.count === 1 ? "sale" : "sales"} · {money(d.amount, d.currency || cur)}</p>}
            </div>
            <SearchField value={search} onChange={setSearch} placeholder="Search code, phone or name" className="w-full" />
            <div className="bg-pale rounded-xl divide-y divide-text/5 overflow-hidden max-h-[45vh] overflow-y-auto">
                {sales.isLoading && <SkeletonRows rows={3} icon />}
                {!sales.isLoading && (d?.items.length ?? 0) === 0 && <p className="p-5 text-sm text-text/70">{q ? "No sales match that search." : "No sales in this period."}</p>}
                {d?.items.map(v => <SaleRow key={v.id} v={v} cur={cur} />)}
            </div>
            {pages > 1 && (
                <div className="flex items-center justify-end gap-2 text-sm">
                    <span className="text-text/70 mr-1">Page {page} of {pages}</span>
                    <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage(p => p - 1)}
                        className="h-9 w-9 flex items-center justify-center rounded-lg bg-pale disabled:opacity-40"><CaretLeftIcon size={14} /></button>
                    <button type="button" aria-label="Next page" disabled={page >= pages} onClick={() => setPage(p => p + 1)}
                        className="h-9 w-9 flex items-center justify-center rounded-lg bg-pale disabled:opacity-40"><CaretRightIcon size={14} /></button>
                </div>
            )}
        </div>
    )
}

/** One agent for the range: money summary, cash collected (and recording more), and every sale. */
const AgentDetail = ({ agent, from, to, cur, startRecording }: { agent: AgentCollection; from: string; to: string; cur: string; startRecording?: boolean }) => {
    const range = { from, to }
    const records = useQuery({ queryKey: collectionKeys.records(agent.agentId, range), queryFn: () => collectionsApi.records(agent.agentId, range) })
    const [recording, setRecording] = useState(Boolean(startRecording))
    const mine = useIsOwnRow()(agent)

    return (
        <div className="flex flex-col gap-4 w-full">
            <div className="flex items-center gap-3">
                <Avatar name={agent.name || agent.email} src={photoUrl(agent.photo)} />
                <div className="min-w-0">
                    <h3 className="text-lg font-semibold">{agent.name || agent.email}</h3>
                    <p className="text-sm text-text/70">{periodLabel(from, to)}</p>
                </div>
            </div>
            <div className="bg-pale rounded-xl px-4 divide-y divide-text/5">
                {[
                    ["Sold (to collect)", `${money(agent.expected, cur)} · ${agent.soldCount} vouchers`],
                    ["Collected", `− ${money(agent.collected, cur)}`],
                    ["Still owed", money(agent.outstanding, cur)],
                ].map(([k, v], i) => (
                    <div key={k} className={`flex justify-between gap-4 py-2.5 text-sm ${i !== 1 ? "font-semibold" : ""}`}>
                        <span className={i !== 1 ? "" : "text-text/70"}>{k}</span>
                        <span className={`text-right ${i === 2 && agent.outstanding <= 0 ? "text-primary" : ""}`}>{i === 2 && agent.outstanding <= 0 ? "Settled" : v}</span>
                    </div>
                ))}
            </div>

            {mine ? (
                <p className="text-sm text-text/70">These are your own sales. The owner or another manager records the cash you hand over.</p>
            ) : recording ? (
                <RecordForm agent={agent} from={from} to={to} cur={cur} onDone={() => setRecording(false)} onCancel={() => setRecording(false)} />
            ) : (
                <button type="button" onClick={() => setRecording(true)}
                    className="flex items-center justify-center gap-2 h-12 rounded-xl bg-primary text-paper font-medium transition hover:opacity-90">
                    <HandCoinsIcon size={18} weight="fill" /> Record cash collected
                </button>
            )}

            <p className="text-sm font-medium">Cash collected</p>
            <div className="bg-pale rounded-xl divide-y divide-text/5 overflow-hidden max-h-[35vh] overflow-y-auto">
                {records.isLoading && <SkeletonRows rows={2} />}
                {!records.isLoading && (records.data?.items.length ?? 0) === 0 && <p className="p-5 text-sm text-text/70">Nothing collected for this period yet.</p>}
                {records.data?.items.map(r => (
                    <RecordRow key={r.id} r={r} cur={cur} />
                ))}
            </div>

            <AgentSales agent={agent} from={from} to={to} cur={cur} />
        </div>
    )
}

/**
 * Collections: for a date range, what each agent sold, the cash collected
 * from them and what they still owe.
 */
const Collections = () => {
    const qc = useQueryClient()
    const isOwnRow = useIsOwnRow()
    const [from, setFrom] = useState(daysAgo(0))
    const [to, setTo] = useState(daysAgo(0))
    const [open, setOpen] = useState<AgentCollection | null>(null)
    // Opened from a row's Collect button: start on the record form.
    const [collectNow, setCollectNow] = useState(false)

    const range = { from, to }
    const list = useQuery({ queryKey: collectionKeys.list(range), queryFn: () => collectionsApi.list(range), placeholderData: keepPreviousData })
    useLive(["agent-sale", "sale", "agent-collection"], () => qc.invalidateQueries({ queryKey: ["collections"] }))

    const data = list.data
    const cur = data?.currency || getCurrency()
    const loading = list.isLoading
    const rangeLabel = from === to ? dayLabel(from) : `${dayLabel(from)} – ${dayLabel(to)}`
    const [search, setSearch] = useState("")
    // Agents who still owe the most first.
    const agents = [...(data?.agents ?? [])].sort((a, b) => b.outstanding - a.outstanding || b.expected - a.expected || b.sold - a.sold)
    const shown = agents.filter(a => matches(search, a.name, a.email, a.phone))
    // Keep the open agent's numbers current when the list refreshes.
    const openAgent = open ? agents.find(a => a.agentId === open.agentId) ?? open : null

    return (
        <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div className="min-w-0">
                    <h3 className="text-xl font-semibold">Collections</h3>
                    <p className="text-sm text-text/40">What each agent sold, the cash you've collected, and what they still owe.</p>
                </div>
                <DatePicker start={from} end={to} setStart={v => setFrom(v || daysAgo(0))} setEnd={v => setTo(v || daysAgo(0))} />
            </div>

            <div className="flex flex-wrap gap-3">
                <StatCard loading={loading} icon={<CoinsIcon size={18} weight="fill" />} label="Sold by agents" title={money(data?.sold ?? 0, cur)} caption={rangeLabel} />
                <StatCard loading={loading} icon={<CheckCircleIcon size={18} weight="fill" />} label="Collected" title={money(data?.collected ?? 0, cur)} caption="Cash received from agents" />
                <StatCard loading={loading} icon={<HourglassIcon size={18} weight="fill" />} label="Still owed" title={money(data?.outstanding ?? 0, cur)} caption="Sold minus collected" />
            </div>

            <SearchField value={search} onChange={setSearch} placeholder="Search agent, email or phone" />

            <div className="bg-pale rounded-xl overflow-hidden">
                <div className="hidden lg:grid grid-cols-[1fr_9rem_9rem_9rem_8rem] gap-4 px-4 py-3 text-xs text-text/45 border-b border-text/5">
                    <span>Agent</span>
                    <span className="text-right">Sold</span>
                    <span className="text-right">Collected</span>
                    <span className="text-right">Still owed</span>
                    <span />
                </div>
                {loading && <SkeletonRows rows={4} icon end="button" />}
                {!loading && agents.length === 0 && (
                    <p className="p-5 text-sm text-text/50">No agents yet. Add team members under Users, then give them vouchers to sell.</p>
                )}
                {agents.length > 0 && shown.length === 0 && <p className="p-5 text-sm text-text/50">No agents match that search.</p>}
                <div className="divide-y divide-text/5">
                    {shown.map(a => (
                        <div key={a.agentId} className="flex flex-col gap-2 px-4 py-3 hover:bg-text/[0.03] lg:grid lg:grid-cols-[1fr_9rem_9rem_9rem_8rem] lg:items-center lg:gap-4">
                            <button type="button" onClick={() => { setCollectNow(false); setOpen(a) }}
                                className="text-left grid grid-cols-2 gap-x-4 gap-y-1 items-center lg:contents">
                                <div className="min-w-0 col-span-2 lg:col-span-1">
                                    <Person name={a.name || a.email} photo={a.photo} sub={`${a.soldCount} vouchers${a.phone ? ` · ${a.phone}` : ""}`} />
                                </div>
                                <p className="text-sm lg:text-right"><span className="lg:hidden text-text/45">Sold </span>{money(a.sold, cur)}</p>
                                <p className="text-sm text-right"><span className="lg:hidden text-text/45">Collected </span>{a.collected ? money(a.collected, cur) : "—"}</p>
                                <p className={`text-sm font-semibold text-right ${a.outstanding <= 0 && a.expected > 0 ? "text-primary" : ""}`}>
                                    <span className="lg:hidden text-text/45 font-normal">Still owed </span>
                                    {a.outstanding <= 0 && a.expected > 0 ? "Settled" : money(a.outstanding, cur)}
                                </p>
                            </button>
                            <div className="flex lg:justify-end">
                                {/* Always available: cash can be owed from an earlier period too. */}
                                {!isOwnRow(a) && <button type="button" onClick={() => { setCollectNow(true); setOpen(a) }}
                                    className="flex w-full lg:w-auto items-center justify-center gap-1.5 h-10 px-4 rounded-lg bg-primary/10 text-primary text-sm font-medium transition hover:bg-primary/15">
                                    <HandCoinsIcon size={16} weight="fill" /> Collect
                                </button>}
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            <Modal open={Boolean(openAgent)} onClose={() => setOpen(null)}>
                {openAgent && <AgentDetail key={`${openAgent.agentId}-${collectNow}`} agent={openAgent} from={data?.from || from} to={data?.to || to} cur={cur} startRecording={collectNow} />}
            </Modal>
        </div>
    )
}

export default Collections
