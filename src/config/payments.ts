/* ============================================================================
 * Payment UI settings (ui/.env)
 *
 * Which aggregator takes the money (pawaPay; IntaSend / Flutterwave on hold) and its keys
 * are decided on the API (PAYMENT_PROVIDER, PAYOUT_PROVIDER): nothing
 * secret may live in a VITE_ variable, because Vite bakes them into the
 * public bundle. These settings only shape how the browser shows a
 * provider's authorisation page and how long it waits.
 * ==========================================================================*/

const env = import.meta.env

const num = (v: string | undefined, def: number) => {
    const n = Number(v)
    return Number.isFinite(n) && n > 0 ? n : def
}

/** "iframe" (default): provider pages open inside the payment dialog.
 *  "redirect": the whole tab goes to the provider and comes back to
 *  /payment/callback (set FLUTTERWAVE_REDIRECT_URL on the API to match). */
export const CHECKOUT_MODE: "iframe" | "redirect" =
    (env.VITE_PAYMENT_CHECKOUT_MODE as string | undefined)?.toLowerCase() === "redirect" ? "redirect" : "iframe"

/** Hosts a provider page may be framed from. "*.example.com" matches
 *  subdomains. Anything else opens in a new tab instead. */
export const CHECKOUT_HOSTS: string[] = (
    (env.VITE_PAYMENT_CHECKOUT_HOSTS as string | undefined) ??
    "checkout.flutterwave.com,checkout-v2.dev-flutterwave.com,ravemodal-dev.herokuapp.com,*.flutterwave.com,*.intasend.com"
).split(",").map(h => h.trim().toLowerCase()).filter(Boolean)

/** How often to ask the API for the payment's status. */
export const POLL_INTERVAL_MS = num(env.VITE_PAYMENT_POLL_INTERVAL_MS as string | undefined, 4000)

/** How long to keep waiting before telling the payer to check later. */
export const POLL_TIMEOUT_MS = num(env.VITE_PAYMENT_POLL_TIMEOUT_MS as string | undefined, 180000)

/** Whether a URL may be shown in the payment iframe. */
export const isFramableCheckout = (url: string): boolean => {
    try {
        const u = new URL(url)
        if (u.protocol !== "https:") return false
        const host = u.hostname.toLowerCase()
        return CHECKOUT_HOSTS.some(h => h.startsWith("*.")
            ? host === h.slice(2) || host.endsWith(h.slice(1))
            : host === h)
    } catch {
        return false
    }
}
