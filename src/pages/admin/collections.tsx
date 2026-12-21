import { useState } from "react"
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { CoinsIcon, HandCoinsIcon, WalletIcon } from "@phosphor-icons/react"
import { AgentCollection, Expense, MANAGER_ROLE, collectionKeys, collectionsApi, money } from "../../api/agent"
import { useAuthStore } from "../../store/auth"
import { useLive } from "../../live/stream"
import DatePicker from "../../components/DatePicker"
import Modal from "../../components/Modal"
import StatCard from "../../components/StatCard"
import { SkeletonList } from "../../components/Skeleton"
import { getCurrency } from "../../utils/currency"
import { notifySuccess } from "../../utils/notify"
import { ExpenseRow, dayLabel } from "../agent/expenses"

const iso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
const daysAgo = (n: number) => {
    const d = new Date()
    d.setDate(d.getDate() - n)
    return iso(d)
}

/** One agent's expenses for the range; the owner can remove ones they don't accept. */
const AgentDetail = ({ agent, from, to, cur }: { agent: AgentCollection; from: string; to: string; cur: string }) => {
    const qc = useQueryClient()
    const range = { from, to }
    const list = useQuery({ queryKey: collectionKeys.expenses(agent.agentId, range), queryFn: () => collectionsApi.expenses(agent.agentId, range) })
    const [removing, setRemoving] = useState<Expense | null>(null)
    // Hotspot Managers view collections read-only.
    const readOnly = useAuthStore(s => s.user?.role) === MANAGER_ROLE
    const remove = useMutation({
        mutationFn: (id: number) => collectionsApi.remove(agent.agentId, id),
        onSuccess: () => {
            notifySuccess("Expense removed")
            setRemoving(null)
            qc.invalidateQueries({ queryKey: ["collections"] })
        },
    })

    return (
        <div className="flex flex-col gap-4 w-full max-w-lg">
            <div>
                <h3 className="text-lg font-semibold">{agent.name || agent.email}</h3>
                <p className="text-sm text-text/50">{dayLabel(from)} – {dayLabel(to)}</p>
            </div>
            <div className="bg-pale rounded-xl px-4 divide-y divide-text/5">
                {[
                    ["Sold", `${money(agent.sold, cur)} · ${agent.soldCount} vouchers`],
                    ["Expenses", `− ${money(agent.expenses, cur)}`],
                    ["Expected to collect", money(agent.expected, cur)],
                ].map(([k, v], i) => (
                    <div key={k} className={`flex justify-between gap-4 py-2.5 text-sm ${i === 2 ? "font-semibold" : ""}`}>
                        <span className={i === 2 ? "" : "text-text/50"}>{k}</span>
                        <span className="text-right">{v}</span>
                    </div>
                ))}
            </div>
            <p className="text-sm font-medium">Expenses</p>
            <div className="bg-pale rounded-xl divide-y divide-text/5 overflow-hidden max-h-[45vh] overflow-y-auto">
                {list.isLoading && <SkeletonList rows={3} className="p-5" />}
                {!list.isLoading && (list.data?.items.length ?? 0) === 0 && <p className="p-5 text-sm text-text/50">No expenses in this period.</p>}
                {list.data?.items.map(e => (
                    <ExpenseRow key={e.id} e={e} cur={cur} busy={remove.isPending} onRemove={readOnly ? undefined : () => setRemoving(e)} />
                ))}
            </div>
            {removing && (
                <div className="flex flex-col gap-3 rounded-xl bg-danger/10 p-4">
                    <p className="text-sm">
                        Remove the {removing.category.toLowerCase()} expense of {money(removing.amount, removing.currency || cur)}? It will
                        no longer be taken off what {agent.name || "this agent"} owes, and they will be told.
                    </p>
                    <div className="flex gap-2 justify-end">
                        <button type="button" onClick={() => setRemoving(null)} className="h-10 px-4 rounded-lg bg-paper">Keep</button>
                        <button type="button" disabled={remove.isPending} onClick={() => remove.mutate(removing.id)}
                            className="h-10 px-4 rounded-lg bg-danger text-paper disabled:opacity-60">
                            {remove.isPending ? "Removing…" : "Remove"}
                        </button>
                    </div>
                </div>
            )}
        </div>
    )
}

/**
 * Collections: for a date range, what each agent sold, what they spent
 * (transport, airtime…) and so how much the owner should collect.
 */
const Collections = () => {
    const qc = useQueryClient()
    const [from, setFrom] = useState(daysAgo(0))
    const [to, setTo] = useState(daysAgo(0))
    const [open, setOpen] = useState<AgentCollection | null>(null)

    const range = { from, to }
    const list = useQuery({ queryKey: collectionKeys.list(range), queryFn: () => collectionsApi.list(range), placeholderData: keepPreviousData })
    useLive(["agent-expense", "agent-sale", "sale"], () => qc.invalidateQueries({ queryKey: ["collections"] }))

    const data = list.data
    const cur = data?.currency || getCurrency()
    const loading = list.isLoading
    const rangeLabel = from === to ? dayLabel(from) : `${dayLabel(from)} – ${dayLabel(to)}`
    // Agents with money to account for first, biggest first.
    const agents = [...(data?.agents ?? [])].sort((a, b) => b.expected - a.expected || b.sold - a.sold)
    // Keep the open agent's numbers current when the list refreshes.
    const openAgent = open ? agents.find(a => a.agentId === open.agentId) ?? open : null

    return (
        <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div className="min-w-0">
                    <h3 className="text-xl font-semibold">Collections</h3>
                    <p className="text-sm text-text/40">What each agent sold, what they spent, and how much to collect from them.</p>
                </div>
                <DatePicker start={from} end={to} setStart={v => setFrom(v || daysAgo(0))} setEnd={v => setTo(v || daysAgo(0))} />
            </div>

            <div className="flex flex-wrap gap-3">
                <StatCard loading={loading} icon={<CoinsIcon size={18} weight="fill" />} label="Sold by agents" title={money(data?.sold ?? 0, cur)} caption={rangeLabel} />
                <StatCard loading={loading} icon={<WalletIcon size={18} weight="fill" />} label="Agents' expenses" title={money(data?.expenses ?? 0, cur)} caption={rangeLabel} />
                <StatCard loading={loading} icon={<HandCoinsIcon size={18} weight="fill" />} label="Expected to collect" title={money(data?.expected ?? 0, cur)} caption="Sold minus expenses" />
            </div>

            <div className="bg-pale rounded-xl overflow-hidden">
                <div className="hidden sm:grid grid-cols-[1fr_9rem_9rem_10rem] gap-4 px-4 py-3 text-xs text-text/45 border-b border-text/5">
                    <span>Agent</span>
                    <span className="text-right">Sold</span>
                    <span className="text-right">Expenses</span>
                    <span className="text-right">To collect</span>
                </div>
                {loading && <SkeletonList rows={4} className="p-5" />}
                {!loading && agents.length === 0 && (
                    <p className="p-5 text-sm text-text/50">No agents yet. Add team members under Users, then give them vouchers to sell.</p>
                )}
                <div className="divide-y divide-text/5">
                    {agents.map(a => (
                        <button key={a.agentId} type="button" onClick={() => setOpen(a)}
                            className="w-full text-left px-4 py-3 hover:bg-text/[0.03] grid grid-cols-2 sm:grid-cols-[1fr_9rem_9rem_10rem] gap-x-4 gap-y-1 items-center">
                            <div className="min-w-0 col-span-2 sm:col-span-1">
                                <p className="truncate">{a.name || a.email}</p>
                                <p className="text-xs text-text/45 truncate">{a.soldCount} vouchers{a.phone ? ` · ${a.phone}` : ""}</p>
                            </div>
                            <p className="text-sm sm:text-right"><span className="sm:hidden text-text/45">Sold </span>{money(a.sold, cur)}</p>
                            <p className="text-sm text-right"><span className="sm:hidden text-text/45">Expenses </span>{a.expenses ? `− ${money(a.expenses, cur)}` : "—"}</p>
                            <p className="text-sm font-semibold col-span-2 sm:col-span-1 sm:text-right">
                                <span className="sm:hidden text-text/45 font-normal">To collect </span>{money(a.expected, cur)}
                            </p>
                        </button>
                    ))}
                </div>
            </div>

            <Modal open={Boolean(openAgent)} onClose={() => setOpen(null)}>
                {openAgent && <AgentDetail agent={openAgent} from={data?.from || from} to={data?.to || to} cur={cur} />}
            </Modal>
        </div>
    )
}

export default Collections
