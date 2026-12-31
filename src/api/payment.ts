import { useQuery } from "@tanstack/react-query"
import { Post, Get } from "./index"
import { isLive, waitForPaymentEvent } from "../live/stream"
import { POLL_INTERVAL_MS, POLL_TIMEOUT_MS } from "../config/payments"

/* ============================================================================
 * Payments — provider-neutral client
 *
 * The backend picks the aggregator (PAYMENT_PROVIDER, pawaPay by default)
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
    /** Aggregator handling it: "pawapay" | "intasend" | "flutterwave" */
    provider: string
    /** Provider page the payer must open to authorise (Flutterwave UG). */
    checkoutUrl?: string
    /** What to try when the PIN prompt has not appeared. */
    promptHelp?: string[]
}

export interface PaymentResult {
    status: "pending" | "successful" | "failed"
    reference: string
    transactionId?: string
    message?: string
    voucherCode?: string
    promptHelp?: string[]
}

/** One provider's market, as configured on the API. */
export interface PaymentMarket {
    provider: string
    environment: "sandbox" | "live" | string
    currency: string      // e.g. "UGX", "KES"
    country: string       // ISO-2, e.g. "UG", "KE"
    dialCode: string      // e.g. "256"
    phoneExample: string  // local format, e.g. "0772 123 456"
    configured: boolean
    /** Whether payouts can go to bank accounts (pawaPay: mobile money only). */
    bankPayouts?: boolean
}

/** GET /payments/config: the collection provider's market, plus the
 *  payout provider's under `payout`. The UI follows these instead of
 *  assuming one country, so switching APP_COUNTRY (or
 *  provider) on the API is all it takes. */
export interface PaymentConfig extends PaymentMarket {
    payout: PaymentMarket
}

/** Cached payment config (country, currency, phone format, environment). */
export const usePaymentConfig = () =>
    useQuery({ queryKey: ["payments", "config"], queryFn: () => paymentsApi.config(), staleTime: 5 * 60_000, retry: 1 })

/** Normalise a stored/session phone (E.164 or local "07..") to E.164 for a dial code. */
export const toE164 = (input: string, dialCode = "256"): string => {
    const trimmed = input.trim()
    if (!trimmed) return ""
    if (trimmed.startsWith("+")) return trimmed.replace(/[^\d+]/g, "")
    let d = trimmed.replace(/\D/g, "")
    if (d.startsWith(dialCode)) d = d.slice(dialCode.length)
    else if (d.startsWith("0")) d = d.slice(1)
    return d ? `+${dialCode}${d}` : ""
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
        promptHelp: p?.promptHelp,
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

/** Poll verify every `intervalMs` for up to `timeoutMs`
 *  (defaults from VITE_PAYMENT_POLL_INTERVAL_MS / _TIMEOUT_MS). */
export const pollVerify = async (
    reference: string,
    {
        intervalMs = POLL_INTERVAL_MS,
        timeoutMs = POLL_TIMEOUT_MS,
        onPending,
    }: { intervalMs?: number; timeoutMs?: number; onPending?: (result: PaymentResult) => void } = {}
): Promise<PaymentResult> => {
    // The live stream announces the outcome the moment the provider
    // confirms it; polling stays as the fallback (and slows down while
    // the stream is connected).
    const live = waitForPaymentEvent(reference)
    // After the event fires once, later rounds fall back to the timer.
    let signal: Promise<boolean> = live.promise.then(() => true)
    const deadline = Date.now() + timeoutMs
    try {
        while (Date.now() < deadline) {
            const wait = isLive() ? Math.max(intervalMs, 10_000) : intervalMs
            const settled = await Promise.race([
                new Promise<boolean>(r => setTimeout(() => r(false), wait)),
                signal,
            ])
            if (settled) signal = new Promise<boolean>(() => {})
            const result = await paymentsApi.verify(reference)
            if (result.status !== "pending") return result
            onPending?.(result)
        }
    } finally {
        live.cancel()
    }
    return {
        status: "failed",
        reference,
        message: "No confirmation yet. If you approved the payment it will still be credited — check Transactions in a minute.",
    }
}
