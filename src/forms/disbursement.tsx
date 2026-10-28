import { useState, useEffect } from "react"
import Modal from "../components/Modal"
import { Base } from "../components/core"
import Dropdown from "../components/Dropdown"

export interface DisbursementFormValues {
    destinationType: string
    bankName: string
    phoneAccount: string
    amount: string
    reason: string
}

export interface DisbursementFormModalProps {
    open: boolean
    onClose: () => void
    onSubmit: (values: DisbursementFormValues) => void
    initialValue?: (DisbursementFormValues & Base) | null
}

const labelClass = "text-sm text-text/60 mb-1 block"
const fieldWrapClass = "bg-pale rounded h-12 flex items-center w-full focus-within:ring-2 focus-within:ring-primary/30"
const bareInputClass = "bg-transparent outline-none w-full h-full px-4"

// --- Phone number handling ------------------------------------------
//
// Displayed to the user in Uganda local format: 0775 000 222.
// Stored/submitted in E.164: +256775000222.
//
// The previous implementation stripped all non-digits with /\D/g before
// doing anything else, which silently deleted the leading "+" on every
// keystroke — there was no way to type a "+" back in, and the value sent
// on submit had already lost it. This version keeps the canonical value
// in E.164 form at all times and only ever formats it for *display*.

// ugandaLocalToE164 converts whatever the user typed (any mix of digits,
// spaces, leading 0 or +256) into a canonical E.164 string. Digits-only
// extraction is intentional here (unlike the old code, this is the ONLY
// place digits get stripped, and it's paired with re-adding +256).
const ugandaLocalToE164 = (input: string): string => {
    let digits = input.replace(/\D/g, "")

    // Strip a leading country code or trunk prefix the user may have
    // typed, so we don't end up with "2560775..." or "0256775...".
    if (digits.startsWith("256")) {
        digits = digits.slice(3)
    } else if (digits.startsWith("0")) {
        digits = digits.slice(1)
    }

    // Cap at 9 digits (a Uganda subscriber number, e.g. 775000222) so
    // continuing to type past a full number doesn't run away.
    digits = digits.slice(0, 9)

    return digits ? `+256${digits}` : ""
}

// e164ToLocalDisplay renders +256775000222 as "0775 000 222". Anything
// that isn't a recognized +256 number (e.g. mid-edit/partial input) falls
// back to showing the raw subscriber digits with the same grouping, so
// the field never looks broken while the user is still typing.
const e164ToLocalDisplay = (value: string): string => {
    const digits = value.replace(/\D/g, "").replace(/^256/, "")
    if (!digits) return ""

    const local = `0${digits}`
    // Group as 4-3-3: "0775 000 222"
    return local.replace(/(\d{4})(\d{0,3})(\d{0,3})/, (_m, a, b, c) =>
        [a, b, c].filter(Boolean).join(" ")
    )
}

// --- Purpose-Specific Field Components ---

const AccountField = ({ label, value, onChange, isCard }: { label: string, value: string, onChange: (v: string) => void, isCard: boolean }) => {
    // For phone numbers, `value` is always canonical E.164 (+256...);
    // this local state holds only what's shown in the input.
    const [displayValue, setDisplayValue] = useState(() => isCard ? value : e164ToLocalDisplay(value))

    // Keep the displayed text in sync if `value` changes from outside
    // (e.g. switching destination type resets it, or editing an existing
    // disbursement populates it).
    useEffect(() => {
        setDisplayValue(isCard ? value : e164ToLocalDisplay(value))
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [value, isCard])

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const raw = e.target.value

        if (isCard) {
            const digitsOnly = raw.replace(/\D/g, '')
            const formatted = digitsOnly.replace(/(\d{4})(?=\d)/g, '$1 ')
            setDisplayValue(formatted)
            onChange(digitsOnly) // card/account numbers: no country-code handling needed
            return
        }

        const e164 = ugandaLocalToE164(raw)
        setDisplayValue(e164ToLocalDisplay(e164))
        onChange(e164)
    }

    return (
        <div className="w-full">
            <label className={labelClass}>{label}</label>
            <div className={fieldWrapClass}>
                <input
                    className={bareInputClass}
                    value={displayValue}
                    onChange={handleChange}
                    placeholder={isCard ? "0000 0000 0000 0000" : "0775 000 222"}
                    type="text"
                    inputMode={isCard ? "numeric" : "tel"}
                />
            </div>
        </div>
    )
}

const CurrencyField = ({ label, value, onChange }: { label: string, value: string, onChange: (v: string) => void }) => {
    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const raw = e.target.value.replace(/\D/g, '') // Strip non-digits
        // Add commas for currency visualization
        const formatted = raw.replace(/\B(?=(\d{3})+(?!\d))/g, ",")
        onChange(formatted)
    }

    return (
        <div className="w-full">
            <label className={labelClass}>{label}</label>
            <div className={fieldWrapClass}>
                <span className="pl-4 text-text/60 text-sm font-medium">UGX</span>
                <input
                    className={bareInputClass}
                    value={value}
                    onChange={handleChange}
                    placeholder="0"
                    type="text"
                />
            </div>
        </div>
    )
}

// --- Main Modal Component ---

interface ModeCopy {
    heading: string
    description: string
    submitLabel: string
}

const MODE_COPY: Record<"create" | "edit", ModeCopy> = {
    create: { heading: "New Disbursement", description: "Send funds to a phone or bank account", submitLabel: "Disburse Funds" },
    edit: { heading: "Edit Disbursement", description: "Modify scheduled disbursement details", submitLabel: "Save changes" },
}

const emptyForm: DisbursementFormValues = {
    destinationType: "Mobile Money",
    bankName: "",
    phoneAccount: "",
    amount: "",
    reason: "Payment"
}

const TYPE_OPTIONS = ["Mobile Money", "Bank Transfer"] as const
const REASON_OPTIONS = ["Payment", "Refund", "Bonus", "Salary"] as const
const BANK_OPTIONS = ["Stanbic Bank", "Centenary Bank", "Absa Bank", "Standard Chartered", "Equity Bank", "Housing Finance"] as const

export default function DisbursementFormModal({ open, onClose, onSubmit, initialValue }: DisbursementFormModalProps) {
    const [form, setForm] = useState<DisbursementFormValues>(emptyForm)

    const mode: "create" | "edit" = initialValue ? "edit" : "create"
    const copy = MODE_COPY[mode]

    useEffect(() => {
        if (open) {
            setForm(initialValue ? {
                destinationType: initialValue.destinationType,
                bankName: initialValue.bankName,
                phoneAccount: initialValue.phoneAccount,
                amount: String(initialValue.amount).replace(/\B(?=(\d{3})+(?!\d))/g, ","),
                reason: initialValue.reason
            } : emptyForm)
        }
    }, [open, initialValue])

    const handleSubmit = () => {
        // Amount: strip presentation commas before handing back.
        // phoneAccount: already canonical E.164 in state (see AccountField)
        // for Mobile Money — no further transformation needed. For Bank
        // Transfer it's a plain account/card number, so strip the
        // display-only grouping spaces the same as before.
        onSubmit({
            ...form,
            amount: form.amount.replace(/\D/g, ''),
            phoneAccount: form.destinationType === "Bank Transfer"
                ? form.phoneAccount.replace(/\s/g, '')
                : form.phoneAccount
        })
    }

    return (
        <Modal
            open={open}
            onClose={onClose}
            position="right"
            actions={
                <div className="flex gap-3 justify-end w-full">
                    <button type="button" onClick={onClose} className="h-11 px-5 rounded border border-text/10 text-text/70 hover:bg-pale">
                        Cancel
                    </button>
                    <button type="button" onClick={handleSubmit} className="h-11 px-5 rounded bg-primary text-paper">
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
                    onChange={(val) => setForm({ ...form, destinationType: val, bankName: val === "Mobile Money" ? "" : form.bankName, phoneAccount: "" })}
                    options={TYPE_OPTIONS}
                />

                {form.destinationType === "Bank Transfer" && (
                    <Dropdown
                        label="Bank Name"
                        value={form.bankName}
                        onChange={(val) => setForm({ ...form, bankName: val })}
                        options={BANK_OPTIONS}
                        placeholder="Select destination bank"
                    />
                )}

                <AccountField
                    label={form.destinationType === "Bank Transfer" ? "Account / Card Number" : "Phone Number"}
                    value={form.phoneAccount}
                    onChange={(val) => setForm({ ...form, phoneAccount: val })}
                    isCard={form.destinationType === "Bank Transfer"}
                />

                <CurrencyField
                    label="Amount"
                    value={form.amount}
                    onChange={(val) => setForm({ ...form, amount: val })}
                />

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