import { Post, Get } from "./index"

/* ============================================================================
 * Provider interface — add new gateways by implementing this shape
 * ==========================================================================*/

export type PaymentStatus = "pending" | "successful" | "failed"

export type PaymentMethod = "mobile_money" | "bank_transfer"

export interface InitiatePaymentParams {
    phone?: string       // E.164 — required only for mobile money
    amount: number
    currency: string     // e.g. "UGX"
    email?: string
    name?: string
    reference: string    // caller-supplied idempotency key
    description: string
    paymentMethod?: PaymentMethod
    redirectUrl?: string
}

export interface PaymentResult {
    status: PaymentStatus
    transactionId?: string
    message?: string
    providerRef?: string
}

/* ============================================================================
 * Flutterwave — Mobile Money (Uganda MTN / Airtel)
 *
 * All calls go through the backend proxy at POST /payments/flutterwave/*
 * so the secret key never touches the browser.
 * ==========================================================================*/
/** Reports whether a verification error message is the transient
 *  "not found yet" state Flutterwave returns before a payment completes. */
export const isPendingVerificationMessage = (msg: string): boolean =>
    msg.toLowerCase().includes("no transaction was found")


interface FWInitResponse {
    status: string          // "success" | "error"
    message: string
    meta?: { authorization?: { redirect?: string; mode?: string } }
    data?: {
        id?: number
        flw_ref?: string
        tx_ref?: string
        // bank transfer (virtual account) details
        account_number?: string
        bank_name?: string
        note?: string
        expiry_date?: string
    }
}

interface FWVerifyResponse {
    status: string
    message: string
    data?: {
        status: string      // "successful" | "pending" | "failed"
        id?: number
        flw_ref?: string
        tx_ref?: string
        amount?: number
        currency?: string
    }
}

export const flutterwaveProvider = {
    /**
     * Initiates a mobile money charge via the backend proxy.
     * Returns the tx_ref to poll against.
     */
    initiate: async (params: InitiatePaymentParams): Promise<{
        txRef: string
        message: string
        redirect?: string
        account?: { accountNumber?: string; bankName?: string; note?: string; expiry?: string }
    }> => {
        const res = await Post<FWInitResponse, any>(
            "payments/flutterwave/charge",
            {
                phone: params.phone,
                amount: params.amount,
                currency: params.currency,
                email: params.email,
                name: params.name,
                reference: params.reference,
                description: params.description,
                paymentMethod: params.paymentMethod,
                redirect_url: params.redirectUrl,
            }
        )
        if (res.status >= 400 || res.data?.status === "error") {
            throw new Error(res.data?.message ?? res.msg ?? "Payment initiation failed")
        }
        const d = res.data?.data
        return {
            txRef: params.reference,
            message: res.data?.message ?? (params.paymentMethod === "bank_transfer"
                ? "Transfer the amount to the account below"
                : "Enter the OTP sent to your phone"),
            redirect: res.data?.meta?.authorization?.redirect,
            account: d?.account_number ? {
                accountNumber: d.account_number,
                bankName: d.bank_name,
                note: d.note,
                expiry: d.expiry_date,
            } : undefined,
        }
    },

    /**
     * Polls the backend to verify a transaction by tx_ref.
     */
    verify: async (txRef: string): Promise<PaymentResult> => {
        const res = await Get<FWVerifyResponse>(`payments/flutterwave/verify/${encodeURIComponent(txRef)}`)
        if (res.status >= 400) {
            const msg = res.msg ?? res.data?.message ?? "Verification failed"
            // Flutterwave reports "No transaction was found for this id" while
            // the payment is still in flight. Treat that as pending so callers
            // keep polling instead of aborting.
            if (isPendingVerificationMessage(msg)) {
                return { status: "pending", message: msg }
            }
            return { status: "failed", message: msg }
        }
        const d = res.data?.data
        const status: PaymentStatus =
            d?.status === "successful" ? "successful"
            : d?.status === "failed" ? "failed"
            : "pending"
        return {
            status,
            transactionId: String(d?.id ?? ""),
            providerRef: d?.flw_ref,
            message: res.data?.message,
        }
    },
}

/* ============================================================================
 * Helpers
 * ==========================================================================*/

/** Generates a unique tx_ref for each payment attempt */
export const generateTxRef = (prefix = "txn") =>
    `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

/** Poll verify every `intervalMs` up to `maxAttempts` times */
export const pollVerify = async (
    txRef: string,
    { intervalMs = 4000, maxAttempts = 15 } = {}
): Promise<PaymentResult> => {
    for (let i = 0; i < maxAttempts; i++) {
        await new Promise(r => setTimeout(r, intervalMs))
        const result = await flutterwaveProvider.verify(txRef)
        if (result.status !== "pending") return result
    }
    return { status: "failed", message: "Payment timed out. Please try again." }
}
