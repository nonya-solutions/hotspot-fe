import { useState, useEffect } from "react"
import Modal from "./Modal"
import { CircleNotch, CreditCard } from "@phosphor-icons/react"
import { useAuthStore } from "../store/auth"
import PhoneField, { isValidPhone } from "./PhoneField"
import { notifyError, notifySuccess } from "../utils/notify"
import CheckoutWindow from "./CheckoutWindow"
import PromptHelp from "./PromptHelp"
import { formatPhoneNumber } from "react-phone-number-input"
import type { Country } from "react-phone-number-input"
import {
    paymentsApi,
    pollVerify,
    toE164,
    usePaymentConfig,
    type PaymentPurpose,
    type PaymentResult,
} from "../api/payment"
import { CHECKOUT_MODE, isFramableCheckout } from "../config/payments"
import { getCountry, getCurrency } from "../utils/currency"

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
    /** What the payment is for (default: wallet top-up). */
    purpose?: PaymentPurpose
    /** Voucher purchases: the package being sold. */
    packageId?: number
    /** Optional phone number (E.164 or local) to prefill from session */
    initialPhone?: string
    /** Optional payer name to prefill from session */
    initialName?: string
}

type Step = "form" | "pending"

const labelClass = "text-sm text-text/60 mb-1 block"
const fieldWrapClass = "bg-field rounded-lg h-12 flex items-center w-full focus-within:ring-2 focus-within:ring-primary/30"
const bareInputClass = "bg-transparent outline-none w-full h-full px-4 text-sm"

/* ============================================================================
 * Component
 * ==========================================================================*/

export default function PaymentModal({
    open,
    onClose,
    onSuccess,
    amount,
    currency = getCurrency(),
    description,
    purpose = "wallet_topup",
    packageId,
    initialPhone,
    initialName,
}: PaymentModalProps) {
    const sessionUser = useAuthStore((s) => s.user)
    const [step, setStep] = useState<Step>("form")
    const [phone, setPhone] = useState("")
    const [name, setName] = useState("")
    // Country, currency and phone format follow the API's active provider
    // (e.g. UG/UGX, or KE/KES while testing in Kenya).
    const config = usePaymentConfig().data
    const country = (config?.country || getCountry()) as Country
    const dialCode = config?.dialCode || "256"
    const shownCurrency = currency
    const sandbox = config?.environment === "sandbox"
    // Provider authorisation page (Flutterwave UG), shown in an iframe so
    // the dashboard never navigates away while it waits.
    const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null)
    const [windowOpen, setWindowOpen] = useState(true)
    const [promptHelp, setPromptHelp] = useState<string[]>()

    useEffect(() => {
        if (open) {
            setStep("form")
            const prefillPhone = initialPhone ?? sessionUser?.phone ?? ""
            const e164 = prefillPhone ? toE164(prefillPhone, dialCode) : ""
            // A saved number from another country is not offered.
            setPhone(e164.startsWith(`+${dialCode}`) ? e164 : "")
            setName(initialName ?? sessionUser?.name ?? "")
            setCheckoutUrl(null)
        }
    }, [open, initialPhone, initialName, sessionUser, dialCode])

    const handlePay = async () => {
        if (!isValidPhone(phone)) return
        setPromptHelp(undefined)
        setStep("pending")
        try {
            const started = await paymentsApi.initiate({
                purpose,
                phone,
                amount,
                currency: shownCurrency,
                name: name || undefined,
                packageId,
            })
            if (started.checkoutUrl) {
                if (CHECKOUT_MODE === "redirect") {
                    // Whole-tab redirect; /payment/callback resumes polling.
                    sessionStorage.setItem("pendingPayment", JSON.stringify({ reference: started.reference, returnPath: window.location.pathname }))
                    window.location.assign(started.checkoutUrl)
                    return
                }
                if (isFramableCheckout(started.checkoutUrl)) {
                    setCheckoutUrl(started.checkoutUrl)
                    setWindowOpen(true)
                } else {
                    // Not an allowed frame host: open it beside the app.
                    window.open(started.checkoutUrl, "_blank", "noopener")
                }
                notifySuccess("Complete the payment in the window shown")
            } else {
                notifySuccess("Approve the Mobile Money prompt on your phone")
            }

            const res = await pollVerify(started.reference, { onPending: r => setPromptHelp(r.promptHelp) })
            setCheckoutUrl(null)
            if (res.status === "successful") {
                notifySuccess(res.transactionId ? `Payment confirmed · Ref ${res.transactionId}` : "Payment confirmed")
                onSuccess(res)
                onClose()
            } else {
                notifyError(res.message ?? "Payment failed. Please try again.")
                setStep("form")
            }
        } catch (err) {
            setCheckoutUrl(null)
            notifyError(err instanceof Error ? err.message : "Payment failed. Please try again.")
            setStep("form")
        }
    }

    const formattedAmount = `${shownCurrency} ${amount.toLocaleString()}`

    const actions = step === "form" ? (
        <div className="flex gap-3 justify-end w-full">
            <button type="button" onClick={onClose} className="h-11 px-5 rounded-lg text-text/70 hover:bg-pale bg-text/[0.04]">
                Cancel
            </button>
            <button
                type="button"
                onClick={handlePay}
                disabled={!isValidPhone(phone)}
                className="h-11 px-6 rounded-lg bg-primary text-paper disabled:opacity-40 flex items-center gap-2"
            >
                <CreditCard size={16} />
                Pay {formattedAmount}
            </button>
        </div>
    ) : undefined

    return (
        <Modal open={open} onClose={step === "pending" ? undefined : onClose} actions={actions}>
            <div className="flex flex-col gap-5 p-1">
                {/* Header */}
                <div className="flex items-start justify-between gap-3">
                    <div>
                        <h2 className="text-base font-semibold">Payment</h2>
                        <p className="text-sm text-text/50">{description}</p>
                    </div>
                    {sandbox && (
                        <span className="shrink-0 rounded-lg px-2 py-0.5 text-xs font-medium bg-orange-400/10 text-orange-400">
                            Sandbox
                        </span>
                    )}
                </div>

                {/* Amount pill */}
                <div className="bg-pale rounded-lg px-4 py-3 flex items-center justify-between">
                    <span className="text-sm text-text/60">Amount due</span>
                    <span className="font-semibold">{formattedAmount}</span>
                </div>

                {step === "form" && (
                    <div className="flex flex-col gap-4">
                        <PhoneField
                            key={country}
                            label="Mobile Money phone"
                            value={phone}
                            onChange={setPhone}
                            defaultCountry={country}
                            countries={[country]}
                            placeholder={config?.phoneExample || undefined}
                            hint={country === "UG" ? "MTN or Airtel Uganda number" : country === "KE" ? "M-Pesa (Safaricom) number" : "Mobile Money number"}
                        />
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

                {step === "pending" && (
                    <div className="flex flex-col gap-4">
                        {checkoutUrl && (
                            <>
                                <CheckoutWindow
                                    url={checkoutUrl}
                                    open={windowOpen}
                                    onClose={() => setWindowOpen(false)}
                                    status="Complete the payment on this page. We'll confirm it automatically."
                                />
                                {!windowOpen && (
                                    <button type="button" onClick={() => setWindowOpen(true)} className="h-10 rounded-lg bg-primary/10 text-primary text-sm font-medium">
                                        Show the payment page
                                    </button>
                                )}
                            </>
                        )}
                        <div className="flex flex-col items-center gap-4 py-4">
                            <CircleNotch size={40} className="animate-spin text-primary" />
                            <p className="text-sm text-text/60 text-center">
                                {checkoutUrl ? "Complete the payment on the payment page…" : "Waiting for the payment to be confirmed…"}
                            </p>
                            <p className="text-xs text-text/40 text-center">
                                A prompt will be sent to <span className="font-mono">{phone ? formatPhoneNumber(phone) : ""}</span>.<br />
                                Enter your Mobile Money PIN to approve it.
                            </p>
                        </div>
                        <PromptHelp steps={promptHelp} />
                    </div>
                )}
            </div>
        </Modal>
    )
}
