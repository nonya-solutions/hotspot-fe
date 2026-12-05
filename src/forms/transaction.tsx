import { useState, useEffect } from "react"
import Modal from "../components/Modal"
import { Base } from "../components/core"
import Dropdown from "../components/Dropdown"
import { amountProblem, getCurrency } from "../utils/currency"
import { notifyError } from "../utils/notify"

export interface TransactionFormValues {
    operation: string
    note: string
    amount: string
}

export interface TransactionFormModalProps {
    open: boolean
    onClose: () => void
    onSubmit: (values: TransactionFormValues) => void
    initialValue?: (TransactionFormValues & Base) | null
}

const labelClass = "text-sm text-text/60 mb-1 block"
const fieldWrapClass = "bg-field rounded-lg h-12 flex items-center w-full focus-within:ring-2 focus-within:ring-primary/30"
const bareInputClass = "bg-transparent outline-none w-full h-full px-4"

const OPERATION_OPTIONS = ["topup", "deduct"] as const

export default function TransactionFormModal({ open, onClose, onSubmit, initialValue }: TransactionFormModalProps) {
    const [form, setForm] = useState<TransactionFormValues>({
        operation: "topup",
        note: "",
        amount: ""
    })

    useEffect(() => {
        if (open) {
            setForm(initialValue ? {
                operation: initialValue.operation,
                note: initialValue.note,
                amount: String(initialValue.amount).replace(/\D/g, '')
            } : { operation: "topup", note: "", amount: "" })
        }
    }, [open, initialValue])

    return (
        <Modal
            open={open}
            onClose={onClose}
            position="right"
            actions={
                <div className="flex gap-3 justify-end w-full">
                    <button type="button" onClick={onClose} className="h-11 px-5 rounded-lg text-text/70 hover:bg-pale bg-text/[0.04]">
                        Cancel
                    </button>
                    <button type="button" onClick={() => { const p = amountProblem(form.amount); if (p) { notifyError(p); return } onSubmit(form) }} className="h-11 px-5 rounded-lg bg-primary text-paper">
                        Save Transaction
                    </button>
                </div>
            }
        >
            <div className="flex flex-col gap-4 p-1">
                <div className="mb-2">
                    <h2 className="text-lg font-semibold">Manual Ledger Adjustment</h2>
                    <p className="text-sm text-text/60">Record a manual credit or debit entry</p>
                </div>

                <Dropdown
                    label="Operation"
                    value={form.operation}
                    onChange={(val) => setForm({ ...form, operation: val })}
                    options={OPERATION_OPTIONS}
                />

                <div className="w-full">
                    <label className={labelClass}>Amount ({getCurrency()})</label>
                    <div className={fieldWrapClass}>
                        <input
                            className={bareInputClass}
                            value={form.amount.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}
                            onChange={e => setForm({ ...form, amount: e.target.value.replace(/\D/g, '') })}
                            placeholder="e.g. 1000"
                        />
                    </div>
                </div>

                <div className="w-full">
                    <label className={labelClass}>Note / Memo</label>
                    <div className={fieldWrapClass}>
                        <input
                            className={bareInputClass}
                            value={form.note}
                            onChange={e => setForm({ ...form, note: e.target.value })}
                            placeholder="e.g. collection or voucher txn charges"
                        />
                    </div>
                </div>
            </div>
        </Modal>
    )
}