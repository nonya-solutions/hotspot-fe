import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { PlusIcon, TrashIcon } from "@phosphor-icons/react"
import { EXPENSE_CATEGORIES, Expense, agentApi, agentKeys, money } from "../../api/agent"
import Modal from "../../components/Modal"
import MoneyField from "../../components/MoneyField"
import { SkeletonList } from "../../components/Skeleton"
import { notifySuccess } from "../../utils/notify"

const iso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`

export const dayLabel = (s: string) => {
    const [y, m, d] = s.split("-").map(Number)
    return new Date(y, m - 1, d).toLocaleDateString([], { day: "numeric", month: "short" })
}

/** One expense row; `onRemove` shows a remove button. */
export const ExpenseRow = ({ e, cur, onRemove, busy }: { e: Expense; cur: string; onRemove?: () => void; busy?: boolean }) => (
    <div className="flex items-center gap-4 px-4 py-3">
        <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">{e.category}</p>
            <p className="text-xs text-text/50 truncate">
                {dayLabel(e.spentOn)}
                {e.note ? ` · ${e.note}` : ""}
            </p>
        </div>
        <p className="text-sm font-semibold shrink-0">{money(e.amount, e.currency || cur)}</p>
        {onRemove && (
            <button type="button" disabled={busy} onClick={onRemove} aria-label="Remove expense"
                className="h-9 w-9 shrink-0 flex items-center justify-center rounded-lg text-text/50 hover:bg-danger/10 hover:text-danger disabled:opacity-40">
                <TrashIcon size={16} />
            </button>
        )}
    </div>
)

/**
 * The agent's expenses for the chosen dates (transport, airtime…). What
 * they spend is taken off what they hand to the owner.
 */
const AgentExpenses = ({ from, to, cur }: { from: string; to: string; cur: string }) => {
    const qc = useQueryClient()
    const range = { from, to }
    const list = useQuery({ queryKey: agentKeys.expenses(range), queryFn: () => agentApi.expenses(range) })

    const [adding, setAdding] = useState(false)
    const [amount, setAmount] = useState("")
    const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0])
    const [note, setNote] = useState("")
    const [day, setDay] = useState(iso(new Date()))
    const [removing, setRemoving] = useState<Expense | null>(null)

    const refresh = () => {
        qc.invalidateQueries({ queryKey: ["agent", "expenses"] })
        qc.invalidateQueries({ queryKey: ["agent", "sales"] })
    }

    const add = useMutation({
        mutationFn: () => agentApi.addExpense({ amount: Number(amount), category, note: note.trim(), spentOn: day }),
        onSuccess: () => {
            notifySuccess("Expense added")
            setAdding(false)
            setAmount("")
            setNote("")
            refresh()
        },
    })
    const remove = useMutation({
        mutationFn: (id: number) => agentApi.deleteExpense(id),
        onSuccess: () => {
            notifySuccess("Expense removed")
            setRemoving(null)
            refresh()
        },
    })

    const open = () => {
        setDay(iso(new Date()))
        setAdding(true)
    }
    const data = list.data
    const minDay = (() => {
        const d = new Date()
        d.setDate(d.getDate() - 90)
        return iso(d)
    })()

    return (
        <div className="flex flex-col gap-3">
            <div className="flex items-end justify-between gap-3">
                <div className="min-w-0">
                    <p className="text-sm font-medium">My expenses</p>
                    <p className="text-xs text-text/45">Money you spent while selling, e.g. transport. It is taken off what you hand over.</p>
                </div>
                <button type="button" onClick={open} className="flex items-center gap-2 h-10 px-4 rounded-lg bg-primary text-paper text-sm shrink-0">
                    <PlusIcon size={16} weight="bold" />
                    Add expense
                </button>
            </div>

            <div className="bg-pale rounded-xl divide-y divide-text/5 overflow-hidden">
                {list.isLoading && <SkeletonList rows={3} className="p-5" />}
                {!list.isLoading && (data?.items.length ?? 0) === 0 && <p className="p-5 text-sm text-text/50">No expenses in this period.</p>}
                {data?.items.map(e => <ExpenseRow key={e.id} e={e} cur={cur} onRemove={() => setRemoving(e)} />)}
                {(data?.items.length ?? 0) > 0 && (
                    <div className="flex justify-between px-4 py-3 text-sm">
                        <span className="text-text/50">Total</span>
                        <span className="font-semibold">{money(data!.total, cur)}</span>
                    </div>
                )}
            </div>

            <Modal
                open={adding}
                onClose={() => setAdding(false)}
                actions={
                    <div className="flex gap-3 justify-end w-full">
                        <button type="button" onClick={() => setAdding(false)} className="h-11 px-5 rounded-lg bg-text/[0.04]">Cancel</button>
                        <button type="button" disabled={add.isPending || !(Number(amount) > 0)} onClick={() => add.mutate()}
                            className="h-11 px-5 rounded-lg bg-primary text-paper disabled:opacity-60">
                            {add.isPending ? "Saving…" : "Add expense"}
                        </button>
                    </div>
                }
            >
                <div className="flex flex-col gap-4 p-1 w-full max-w-md">
                    <div>
                        <h3 className="text-lg font-semibold">Add an expense</h3>
                        <p className="text-sm text-text/50">The owner sees it, and it is taken off what you owe for that day.</p>
                    </div>
                    <MoneyField label="Amount" value={amount} onChange={setAmount} currency={cur} />
                    <div>
                        <p className="text-sm text-text/60 mb-1">What for</p>
                        <div className="flex flex-wrap gap-2">
                            {EXPENSE_CATEGORIES.map(c => (
                                <button key={c} type="button" onClick={() => setCategory(c)}
                                    className={`h-9 px-3.5 rounded-lg text-sm ${category === c ? "bg-primary text-paper" : "bg-field text-text/70"}`}>
                                    {c}
                                </button>
                            ))}
                        </div>
                    </div>
                    <label className="flex flex-col gap-1">
                        <span className="text-sm text-text/60">Day</span>
                        <input type="date" value={day} min={minDay} max={iso(new Date())} onChange={e => setDay(e.target.value)}
                            className="bg-field rounded-lg h-12 px-4 outline-none" />
                    </label>
                    <label className="flex flex-col gap-1">
                        <span className="text-sm text-text/60">Note (optional)</span>
                        <input value={note} maxLength={200} onChange={e => setNote(e.target.value)} placeholder="e.g. Boda to Kireka"
                            className="bg-field rounded-lg h-12 px-4 outline-none" />
                    </label>
                </div>
            </Modal>

            <Modal
                open={Boolean(removing)}
                onClose={() => setRemoving(null)}
                actions={
                    <div className="flex gap-3 justify-end w-full">
                        <button type="button" onClick={() => setRemoving(null)} className="h-11 px-5 rounded-lg bg-text/[0.04]">Cancel</button>
                        <button type="button" disabled={remove.isPending} onClick={() => removing && remove.mutate(removing.id)}
                            className="h-11 px-5 rounded-lg bg-danger text-paper disabled:opacity-60">
                            {remove.isPending ? "Removing…" : "Remove"}
                        </button>
                    </div>
                }
            >
                <p>Remove the {removing?.category.toLowerCase()} expense of {removing ? money(removing.amount, removing.currency || cur) : ""}?</p>
            </Modal>
        </div>
    )
}

export default AgentExpenses
