import { useState, useEffect } from "react"
import Modal from "./Modal"
import {
    CircleNotch,
    CheckCircle,
    XCircle,
    Phone,
    CreditCard,
} from "@phosphor-icons/react"
import { useAuthStore } from "../store/auth"
import {
    flutterwaveProvider,
    pollVerify,
    generateTxRef,
    type InitiatePaymentParams,
    type PaymentResult,
    type PaymentMethod,
} from "../api/payment"

/* ============================================================================
 * Types
 * ==========================================================================*/

export interface PaymentModalProps {
    open: boolean
    onClose: () => void
    /** Called only on successful payment — proceed with the original action */
    onSuccess: (result: PaymentResult) => void
    amount: number
    currency?: string
    description: string
    /** Prefix for the auto-generated tx_ref */
    txRefPrefix?: string
    /** Optional phone number (E.164 or local) to prefill from session */
    initialPhone?: string
    /** Optional payer name to prefill from session */
    initialName?: string
}

type Step = "form" | "pending" | "success" | "failed"

const labelClass = "text-sm text-text/60 mb-1 block"
const fieldWrapClass = "bg-pale rounded h-12 flex items-center w-full focus-within:ring-2 focus-within:ring-primary/30"
const bareInputClass = "bg-transparent outline-none w-full h-full px-4 text-sm"

/* ============================================================================
 * Phone helpers (Uganda)
 * ==========================================================================*/

const toE164 = (input: string): string => {
    let d = input.replace(/\D/g, "")
    if (d.startsWith("256")) d = d.slice(3)
    else if (d.startsWith("0")) d = d.slice(1)
    return d ? `+256${d.slice(0, 9)}` : ""
}

const toDisplay = (e164: string): string => {
    const d = e164.replace(/\D/g, "").replace(/^256/, "")
    if (!d) return ""
    return `0${d}`.replace(/(\d{4})(\d{0,3})(\d{0,3})/, (_, a, b, c) =>
        [a, b, c].filter(Boolean).join(" ")
    )
}

/* ============================================================================
 * Component
 * ==========================================================================*/

const BANK_TRANSFER_CURRENCIES = new Set(["NGN", "GHS"])

export default function PaymentModal({
    open,
    onClose,
    onSuccess,
    amount,
    currency = "UGX",
    description,
    txRefPrefix = "txn",
    initialPhone,
    initialName,
}: PaymentModalProps) {
    const sessionUser = useAuthStore((s) => s.user)
    const [step, setStep] = useState<Step>("form")
    const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("mobile_money")
    const [phone, setPhone] = useState("")
    const [displayPhone, setDisplayPhone] = useState("")
    const [name, setName] = useState("")
    const [statusMessage, setStatusMessage] = useState("")
    const [result, setResult] = useState<PaymentResult | null>(null)
    const [accountDetails, setAccountDetails] = useState<{ accountNumber?: string; bankName?: string; note?: string; expiry?: string } | null>(null)
    const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null)
    const bankTransferSupported = BANK_TRANSFER_CURRENCIES.has(currency.toUpperCase())

    useEffect(() => {
        if (open) {
            setStep("form")
            setPaymentMethod("mobile_money")
            const prefillPhone = initialPhone ?? sessionUser?.phone ?? ""
            const e164 = prefillPhone ? toE164(prefillPhone) : ""
            setPhone(e164)
            setDisplayPhone(e164 ? toDisplay(e164) : "")
            setName(initialName ?? sessionUser?.name ?? "")
            setStatusMessage("")
            setResult(null)
            setAccountDetails(null)
            setCheckoutUrl(null)
        }
    }, [open, initialPhone, initialName, sessionUser])

    useEffect(() => {
        if (!bankTransferSupported && paymentMethod === "bank_transfer") {
            setPaymentMethod("mobile_money")
        }
    }, [bankTransferSupported, paymentMethod])

    const handlePhoneChange = (raw: string) => {
        const e164 = toE164(raw)
        setPhone(e164)
        setDisplayPhone(toDisplay(e164))
    }

    const handlePay = async () => {
        if (paymentMethod === "mobile_money" && (!phone || phone.length < 10)) return
        setStep("pending")
        setStatusMessage("Initiating payment…")
        setAccountDetails(null)

        const txRef = generateTxRef(txRefPrefix)
        const params: InitiatePaymentParams = {
            phone: paymentMethod === "mobile_money" ? phone : undefined,
            amount,
            currency,
            name: name || undefined,
            reference: txRef,
            description,
            paymentMethod,
            redirectUrl: `${window.location.origin}/payment/callback?return=${encodeURIComponent(window.location.pathname)}`,
        }

        try {
            const { message, redirect, account } = await flutterwaveProvider.initiate(params)
            if (redirect) {
                sessionStorage.setItem("pendingPayment", JSON.stringify({ txRef, returnPath: window.location.pathname }))
                // Embed the Flutterwave checkout in an iframe inside this
                // modal instead of opening a new tab or redirecting.
                setCheckoutUrl(redirect)
                setStatusMessage("Complete the payment in the window below…")
            }
            if (account) setAccountDetails(account)
            setStatusMessage(message)

            const res = await pollVerify(txRef)
            setResult(res)

            if (res.status === "successful") {
                setCheckoutUrl(null)
                setStep("success")
                setStatusMessage("Payment confirmed!")
            } else {
                setCheckoutUrl(null)
                setStep("failed")
                setStatusMessage(res.message ?? "Payment failed. Please try again.")
            }
        } catch (err) {
            setCheckoutUrl(null)
            setStep("failed")
            setStatusMessage(err instanceof Error ? err.message : "Payment failed")
        }
    }

    const formattedAmount = `${currency} ${amount.toLocaleString()}`

    const actions = (() => {
        if (step === "form") return (
            <div className="flex gap-3 justify-end w-full">
                <button type="button" onClick={onClose} className="h-11 px-5 rounded border border-text/10 text-text/70 hover:bg-pale">
                    Cancel
                </button>
                <button
                    type="button"
                    onClick={handlePay}
                    disabled={paymentMethod === "mobile_money" && (!phone || phone.length < 10)}
                    className="h-11 px-6 rounded bg-primary text-paper disabled:opacity-40 flex items-center gap-2"
                >
                    <CreditCard size={16} />
                    Pay {formattedAmount}
                </button>
            </div>
        )
        if (step === "success") return (
            <div className="flex gap-3 justify-end w-full">
                <button
                    type="button"
                    onClick={() => { onSuccess(result!); onClose() }}
                    className="h-11 px-6 rounded bg-primary text-paper"
                >
                    Continue
                </button>
            </div>
        )
        if (step === "failed") return (
            <div className="flex gap-3 justify-end w-full">
                <button type="button" onClick={onClose} className="h-11 px-5 rounded border border-text/10 text-text/70 hover:bg-pale">
                    Cancel
                </button>
                <button type="button" onClick={() => setStep("form")} className="h-11 px-5 rounded bg-primary text-paper">
                    Try again
                </button>
            </div>
        )
        return undefined
    })()

    return (
        <Modal open={open} onClose={step === "pending" ? undefined : onClose} actions={actions}>
            <div className="flex flex-col gap-5 p-1">
                {/* Header */}
                <div>
                    <h2 className="text-base font-semibold">Payment</h2>
                    <p className="text-sm text-text/50">{description}</p>
                </div>

                {/* Amount pill */}
                <div className="bg-pale rounded-lg px-4 py-3 flex items-center justify-between">
                    <span className="text-sm text-text/60">Amount due</span>
                    <span className="font-semibold">{formattedAmount}</span>
                </div>

                {/* Step: form */}
                {step === "form" && (
                    <div className="flex flex-col gap-4">
                        <div>
                            <label className={labelClass}>Payment method</label>
                            <div className={bankTransferSupported ? "grid grid-cols-2 gap-2" : "grid grid-cols-1 gap-2"}>
                                {([
                                    { value: "mobile_money", label: "Mobile Money" },
                                    ...(bankTransferSupported ? [{ value: "bank_transfer", label: "Bank Transfer" }] : []),
                                ] as { value: PaymentMethod; label: string }[]).map(opt => (
                                    <button
                                        key={opt.value}
                                        type="button"
                                        onClick={() => setPaymentMethod(opt.value)}
                                        className={`h-11 rounded border text-sm font-medium transition ${
                                            paymentMethod === opt.value
                                                ? "border-primary bg-primary/10 text-primary"
                                                : "border-text/10 text-text/70 hover:bg-pale"
                                        }`}
                                    >
                                        {opt.label}
                                    </button>
                                ))}
                            </div>
                            {!bankTransferSupported && (
                                <p className="text-xs text-text/40 mt-1">Bank transfer is only available for NGN and GHS.</p>
                            )}
                        </div>
                        {paymentMethod === "mobile_money" && (
                            <div>
                                <label className={labelClass}>Mobile Money Phone</label>
                                <div className={fieldWrapClass}>
                                    <span className="pl-4 text-text/40 shrink-0"><Phone size={16} /></span>
                                    <input
                                        className={bareInputClass}
                                        type="tel"
                                        placeholder="0775 000 222"
                                        value={displayPhone}
                                        onChange={e => handlePhoneChange(e.target.value)}
                                    />
                                </div>
                                <p className="text-xs text-text/40 mt-1">MTN or Airtel Uganda number</p>
                            </div>
                        )}
                        <div>
                            <label className={labelClass}>Name (optional)</label>
                            <div className={fieldWrapClass}>
                                <input
                                    className={bareInputClass}
                                    placeholder="Payer name"
                                    value={name}
                                    onChange={e => setName(e.target.value)}
                                />
                            </div>
                        </div>
                    </div>
                )}

                {/* Step: pending */}
                {step === "pending" && (
                    <div className="flex flex-col gap-4 py-2">
                        {checkoutUrl && (
                            <div className="w-full rounded-lg overflow-hidden border border-text/10 bg-pale">
                                <iframe
                                    src={checkoutUrl}
                                    title="Flutterwave checkout"
                                    className="w-full"
                                    style={{ height: "60vh", border: "0" }}
                                    allow="payment *"
                                    sandbox="allow-forms allow-scripts allow-same-origin allow-popups allow-top-navigation"
                                />
                            </div>
                        )}
                        <div className="flex flex-col items-center gap-4 py-4">
                            <CircleNotch size={40} className="animate-spin text-primary" />
                            <p className="text-sm text-text/60 text-center">{statusMessage}</p>
                        {paymentMethod === "mobile_money" && (
                            <p className="text-xs text-text/40 text-center">
                                A prompt has been sent to <span className="font-mono">{displayPhone}</span>.<br />
                                Approve it on your phone to complete payment.
                            </p>
                        )}
                        {paymentMethod === "bank_transfer" && accountDetails && (
                            <div className="w-full bg-pale rounded-lg px-4 py-3 text-sm flex flex-col gap-1">
                                {accountDetails.bankName && (
                                    <div className="flex justify-between"><span className="text-text/60">Bank</span><span className="font-medium">{accountDetails.bankName}</span></div>
                                )}
                                {accountDetails.accountNumber && (
                                    <div className="flex justify-between"><span className="text-text/60">Account</span><span className="font-mono">{accountDetails.accountNumber}</span></div>
                                )}
                                {accountDetails.note && (
                                    <div className="flex justify-between"><span className="text-text/60">Reference</span><span className="font-mono">{accountDetails.note}</span></div>
                                )}
                                {accountDetails.expiry && (
                                    <div className="flex justify-between"><span className="text-text/60">Expires</span><span>{accountDetails.expiry}</span></div>
                                )}
                                <p className="text-xs text-text/40 mt-2">Transfer the exact amount, then wait for confirmation.</p>
                            </div>
                        )}
                    </div>
                    </div>
                )}

                {/* Step: success */}
                {step === "success" && (
                    <div className="flex flex-col items-center gap-4 py-6">
                        <CheckCircle size={40} weight="fill" className="text-primary" />
                        <p className="text-sm font-medium">{statusMessage}</p>
                        {result?.transactionId && (
                            <p className="text-xs text-text/40 font-mono">Ref: {result.transactionId}</p>
                        )}
                    </div>
                )}

                {/* Step: failed */}
                {step === "failed" && (
                    <div className="flex flex-col items-center gap-4 py-6">
                        <XCircle size={40} weight="fill" className="text-danger" />
                        <p className="text-sm text-text/60 text-center">{statusMessage}</p>
                    </div>
                )}
            </div>
        </Modal>
    )
}
