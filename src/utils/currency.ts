/**
 * The app's one currency: APP_CURRENCY on the API (GET /public/app-config),
 * the same one prices, payments and payouts use. Every amount on screen -
 * dashboard and landing page - uses it, never a hard-coded "UGX".
 *
 * Kept in a module variable (and localStorage, so the first paint is
 * already right) because plain formatters like formatUGX() are called
 * outside React hooks.
 */
const KEY = "nf_currency"
const COUNTRY: Record<string, string> = { UGX: "UG", KES: "KE", TZS: "TZ", RWF: "RW" }

let current = (typeof localStorage !== "undefined" && localStorage.getItem(KEY)) || "UGX"

/** The smallest amount accepted anywhere money is entered. */
export const MIN_AMOUNT = 500

export const getCurrency = () => current
export const getCurrencyCountry = () => COUNTRY[current] ?? ""

/** "KES 1,500" */
export const money = (amount: number | string) =>
    `${current} ${Math.round(Number(amount) || 0).toLocaleString("en-US")}`

/** Problem with an entered amount, or null when it is fine. */
export const amountProblem = (amount: number | string, label = "Amount"): string | null => {
    const n = Number(String(amount).replace(/[^\d.]/g, ""))
    if (!n) return `${label} is required`
    if (n < MIN_AMOUNT) return `${label} must be at least ${money(MIN_AMOUNT)}`
    return null
}

/** Switches the business currency; true when it changed. */
export const setCurrency = (c?: string): boolean => {
    const next = c?.trim().toUpperCase()
    if (!next || next === current) return false
    current = next
    localStorage.setItem(KEY, next)
    return true
}
