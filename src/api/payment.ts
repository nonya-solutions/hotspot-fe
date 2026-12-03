import { Post, Get } from "./index"
import { POLL_INTERVAL_MS, POLL_TIMEOUT_MS } from "../config/payments"

/* ============================================================================
 * Payments — provider-neutral client
 *
 * The backend picks the aggregator (PAYMENT_PROVIDER, IntaSend by default)
 * and keeps every key server-side. The browser only starts a payment and
 * polls its status; the provider's webhook settles it on the server.
 * ==========================================================================*/

export type PaymentStatus = "pending" | "processing" | "successful" | "failed" | "canceled"

export type PaymentPurpose = "wallet_topup" | "voucher_purchase"

export interface InitiatePaymentParams {
    purpose?: PaymentPurpose
    phone: string        // E.164 or local; the server normalises it
    amount: number       // ignored for voucher purchases (the package price is used)
    currency?: string    // e.g. "UGX"
    name?: string
    email?: string
    packageId?: number   // voucher purchases
    routerId?: number    // voucher purchases (defaults to the selected router)
}

export interface PaymentRecord {
    reference: string
    purpose: PaymentPurpose
    status: PaymentStatus
    message: string
    amount: number
    currency: string
    providerRef?: string
    environment: "sandbox" | "live" | string
    failureReason?: string
    voucherCode?: string
    /** Aggregator handling it: "intasend" | "flutterwave" */
    provider: string
    /** Provider page the payer must open to authorise (Flutterwave UG). */
    checkoutUrl?: string
}

export interface PaymentResult {
    status: "pending" | "successful" | "failed"
    reference: string
    transactionId?: string
    message?: string
    voucherCode?: string
}

export interface PaymentConfig {
    provider: string
    environment: "sandbox" | "live" | string
    currency: string
    country: string
    configured: boolean
}

const toResult = (p: PaymentRecord | undefined, reference: string): PaymentResult => {
    const status = p?.status
    return {
        status: status === "successful" ? "successful"
            : status === "failed" || status === "canceled" ? "failed"
            : "pending",
        reference,
        transactionId: p?.providerRef,
        message: p?.failureReason || p?.message,
        voucherCode: p?.voucherCode,
    }
}

export const paymentsApi = {
    /** Active provider / environment (for a "Sandbox" badge). */
    config: async (): Promise<PaymentConfig | undefined> => {
        const res = await Get<PaymentConfig>("payments/config", { silent: true })
        return res.data
    },

    /** Sends the Mobile Money prompt to the payer's phone. */
    initiate: async (params: InitiatePaymentParams): Promise<PaymentRecord> => {
        // Long timeout: the server waits for the provider to accept the
        // prompt. Silent: the caller reports errors itself.
        const res = await Post<PaymentRecord, InitiatePaymentParams>("payments/collect", {
            purpose: params.purpose ?? "wallet_topup",
            ...params,
        }, { timeoutMs: 45000, silent: true })
        if (res.status >= 400 || !res.data?.reference) {
            throw new Error(res.msg ?? "Payment could not be started")
        }
        return res.data
    },

    /** Current state of a payment (the server re-checks with the provider). */
    verify: async (reference: string): Promise<PaymentResult> => {
        let res
        try {
            res = await Get<PaymentRecord>(`payments/${encodeURIComponent(reference)}`, { timeoutMs: 20000, silent: true })
        } catch {
            // Network blip while polling: keep waiting.
            return { status: "pending", reference }
        }
        if (res.status >= 400) {
            return { status: "failed", reference, message: res.msg ?? "Verification failed" }
        }
        return toResult(res.data, reference)
    },
}

/* ============================================================================
 * Helpers
 * ==========================================================================*/

/** Poll verify every `intervalMs` up to `maxAttempts` times
 *  (defaults from VITE_PAYMENT_POLL_INTERVAL_MS / _TIMEOUT_MS). */
export const pollVerify = async (
    reference: string,
    {
        intervalMs = POLL_INTERVAL_MS,
        maxAttempts = Math.ceil(POLL_TIMEOUT_MS / POLL_INTERVAL_MS),
    } = {}
): Promise<PaymentResult> => {
    for (let i = 0; i < maxAttempts; i++) {
        await new Promise(r => setTimeout(r, intervalMs))
        const result = await paymentsApi.verify(reference)
        if (result.status !== "pending") return result
    }
    return {
        status: "failed",
        reference,
        message: "No confirmation yet. If you approved the payment it will still be credited — check Transactions in a minute.",
    }
}
