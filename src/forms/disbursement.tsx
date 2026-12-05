import { useState, useEffect } from "react"
import Modal from "../components/Modal"
import { Base } from "../components/core"
import Dropdown from "../components/Dropdown"
import PhoneField, { isValidPhone } from "../components/PhoneField"
import type { Country } from "react-phone-number-input"
import { usePaymentConfig } from "../api/payment"
import MoneyField from "../components/MoneyField"
import { useContact } from "../api/platform"
import { payoutFee } from "../utils/fees"
import BankLogo, { BANKS, networkForPhone, networksFor } from "../components/BankLogo"
import { BankIcon } from "@phosphor-icons/react"
import { getCurrency } from "../utils/currency"
import { MIN_AMOUNT } from "../utils/currency"

export interface DisbursementFormValues {
    destinationType: string
    bankName: string
    phoneAccount: string
    /** Account holder name, when known. */
    payee?: string
    amount: string
    reason: string
}

export interface DisbursementFormModalProps {
    open: boolean
    onClose: () => void
    onSubmit: (values: DisbursementFormValues) => void
    initialValue?: (DisbursementFormValues & Base) | null
}

// --- Main Modal Component ---

interface ModeCopy {
    heading: string
    description: string
    submitLabel: string
}

const MODE_COPY: Record<"create" | "edit", ModeCopy> = {
    create: { heading: "New Disbursement", description: "Send funds to a mobile money number or bank account", submitLabel: "Disburse Funds" },
    edit: { heading: "Edit Disbursement", description: "Modify scheduled disbursement details", submitLabel: "Save changes" },
}

const emptyForm: DisbursementFormValues = {
    destinationType: "Mobile Money",
    bankName: "",
    phoneAccount: "",
    amount: "",
    reason: "Payment",
    payee: "",
}

// A bank payout needs the bank, the account number and the name on the
// account (payment providers transfer to accounts, not card numbers).
interface BankAccount { number: string; name: string }
const emptyAccount: BankAccount = { number: "", name: "" }
const accountOk = (a: BankAccount) => /^\d{6,20}$/.test(a.number) && a.name.trim().length >= 2
const BANK_OPTIONS = BANKS.map(b => ({ value: b.name, label: b.name, icon: <BankLogo institution={b} size={20} /> }))

const labelClass = "text-sm text-text/60 mb-1 block"
const fieldWrapClass = "bg-field rounded-lg h-12 flex items-center w-full focus-within:ring-2 focus-within:ring-primary/30"
const inputClass = "bg-transparent outline-none w-full h-full px-4 text-sm"

const REASON_OPTIONS = ["Payment", "Refund", "Bonus", "Salary"] as const
const typeDropdown = (country?: string) => {
    const [first, second] = networksFor(country)
    return [
        {
            value: "Mobile Money" as const,
            label: "Mobile Money",
            icon: (
                <span className="flex -space-x-1.5">
                    <BankLogo institution={first} size={20} />
                    <BankLogo institution={second} size={20} />
                </span>
            ),
        },
        { value: "Bank Transfer" as const, label: "Bank account", icon: <BankIcon size={20} className="text-primary" /> },
    ]
}

export default function DisbursementFormModal({ open, onClose, onSubmit, initialValue }: DisbursementFormModalProps) {
    const [form, setForm] = useState<DisbursementFormValues>(emptyForm)
    const [account, setAccount] = useState<BankAccount>(emptyAccount)

    const mode: "create" | "edit" = initialValue ? "edit" : "create"
    const copy = MODE_COPY[mode]

    useEffect(() => {
        if (open) {
            setForm(initialValue ? {
                destinationType: initialValue.destinationType,
                bankName: initialValue.bankName,
                phoneAccount: initialValue.phoneAccount,
                amount: String(initialValue.amount).replace(/\B(?=(\d{3})+(?!\d))/g, ","),
                reason: initialValue.reason,
                payee: initialValue.payee ?? "",
            } : emptyForm)
            setAccount(initialValue?.destinationType === "Bank Transfer"
                ? { number: initialValue.phoneAccount, name: initialValue.payee ?? "" }
                : emptyAccount)
        }
    }, [open, initialValue])

    // The payout provider's market (API config) decides which numbers
    // are accepted, e.g. Kenya while testing IntaSend in KE/KES.
    const payoutMarket = usePaymentConfig().data?.payout
    const payoutCountry = (payoutMarket?.country || "UG") as Country
    const cur = payoutMarket?.currency || getCurrency()
    const isBank = form.destinationType === "Bank Transfer"
    const amountOk = Number(form.amount.replace(/\D/g, "")) > 0
    const destinationOk = isBank ? accountOk(account) && Boolean(form.bankName) : isValidPhone(form.phoneAccount)
    // Fee preview, from the same platform settings the API charges with.
    const fees = useContact().data
    const amountNum = Number(form.amount.replace(/\D/g, "")) || 0
    const minPayout = Math.max(MIN_AMOUNT, Number(fees?.["disbursements.minimumAmount"] || 0))
    const maxPayout = Number(fees?.["disbursements.maximumAmount"] || 0)
    const fee = payoutFee(fees as Record<string, string> | undefined, form.destinationType, amountNum)
    let limitError = ""
    if (amountNum > 0 && minPayout > 0 && amountNum < minPayout) limitError = `The minimum payout is ${cur} ${minPayout.toLocaleString()}`
    else if (amountNum > 0 && maxPayout > 0 && amountNum > maxPayout) limitError = `The maximum payout is ${cur} ${maxPayout.toLocaleString()}`
    else if (amountNum > 0 && fees && fee === null) limitError = "No fee band covers this amount"
    const canSubmit = !limitError && amountOk && destinationOk && (!isBank || Boolean(form.bankName))

    const handleSubmit = () => {
        if (!canSubmit) return
        // Amount: strip presentation commas. Mobile Money numbers are
        // already E.164 (PhoneField). Bank destinations are digits only.
        onSubmit({
            ...form,
            amount: form.amount.replace(/\D/g, ""),
            phoneAccount: isBank ? account.number : form.phoneAccount,
            payee: isBank ? account.name.trim().toUpperCase() : form.payee,
        })
    }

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
                    <button type="button" onClick={handleSubmit} disabled={!canSubmit} className="h-11 px-5 rounded-lg bg-primary text-paper disabled:opacity-40">
                        {copy.submitLabel}
                    </button>
                </div>
            }
        >
            <div className="flex flex-col gap-4 p-1">
                <div className="mb-2">
                    <h2 className="text-lg font-semibold">{copy.heading}</h2>
                    <p className="text-sm text-text/60">{copy.description}</p>
                </div>

                <Dropdown
                    label="Destination Type"
                    value={form.destinationType}
                    onChange={(val) => { setForm({ ...form, destinationType: val, bankName: val === "Mobile Money" ? "" : form.bankName, phoneAccount: "" }); setAccount(emptyAccount) }}
                    options={typeDropdown(payoutCountry)}
                />

                {!isBank && (
                    <PhoneField
                        key={payoutCountry}
                        label="Phone number"
                        value={form.phoneAccount}
                        onChange={(val) => setForm({ ...form, phoneAccount: val })}
                        defaultCountry={payoutCountry}
                        countries={[payoutCountry]}
                        placeholder={payoutMarket?.phoneExample || undefined}
                        hint={payoutCountry === "UG" ? "MTN or Airtel Uganda number" : payoutCountry === "KE" ? "M-Pesa (Safaricom) number" : "Mobile Money number"}
                    />
                )}
                {!isBank && networkForPhone(form.phoneAccount) && (
                    <div className="-mt-2 flex items-center gap-2 text-xs text-text/60">
                        <BankLogo institution={networkForPhone(form.phoneAccount)} size={18} />
                        Sending to {networkForPhone(form.phoneAccount)!.name}
                    </div>
                )}

                {isBank && (
                    <>
                        <Dropdown
                            label="Bank"
                            value={form.bankName}
                            onChange={(bankName) => setForm(f => ({ ...f, bankName }))}
                            options={BANK_OPTIONS}
                            placeholder="Select a bank"
                        />
                        <div>
                            <label className={labelClass}>Account number</label>
                            <div className={fieldWrapClass}>
                                <input
                                    className={`${inputClass} tabular-nums`}
                                    inputMode="numeric"
                                    autoComplete="off"
                                    placeholder="e.g. 9030012345678"
                                    value={account.number}
                                    onChange={e => setAccount(a => ({ ...a, number: e.target.value.replace(/\D/g, "").slice(0, 20) }))}
                                />
                            </div>
                            {account.number.length > 0 && account.number.length < 6 && (
                                <p className="text-xs text-danger mt-1">Account numbers have at least 6 digits</p>
                            )}
                        </div>
                        <div>
                            <label className={labelClass}>Account name</label>
                            <div className={fieldWrapClass}>
                                <input
                                    className={inputClass}
                                    autoComplete="off"
                                    placeholder="Name on the bank account"
                                    value={account.name}
                                    onChange={e => setAccount(a => ({ ...a, name: e.target.value }))}
                                />
                            </div>
                            <p className="text-xs text-text/40 mt-1">Must match the bank's records, or the transfer may be returned.</p>
                        </div>
                    </>
                )}

                <MoneyField
                    label="Amount"
                    value={form.amount}
                    onChange={(val) => setForm({ ...form, amount: val })}
                    currency={cur}
                    country={payoutCountry}
                />
                {amountNum > 0 && (
                    limitError ? (
                        <p className="-mt-2 text-xs text-danger">{limitError}</p>
                    ) : fee !== null && (
                        <div className="-mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-text/[0.04] px-3 py-2 text-xs">
                            <span className="text-text/60">Fee <span className="font-medium text-text">{cur} {fee.toLocaleString()}</span></span>
                            <span className="text-text/60">Total deducted <span className="font-semibold text-text">{cur} {(amountNum + fee).toLocaleString()}</span></span>
                        </div>
                    )
                )}

                <Dropdown
                    label="Reason"
                    value={form.reason}
                    onChange={(val) => setForm({ ...form, reason: val })}
                    options={REASON_OPTIONS}
                    placeholder="Select reason"
                />
            </div>
        </Modal>
    )
}