/**
 * The app's one currency, from APP_COUNTRY on the API (GET /public/app-config),
 * the same one prices, payments and payouts use. Every amount on screen -
 * dashboard and landing page - uses it, never a hard-coded "UGX".
 *
 * Kept in a module variable (and localStorage, so the first paint is
 * already right) because plain formatters like formatUGX() are called
 * outside React hooks.
 */
const KEY = "nf_currency"
const COUNTRY_KEY = "nf_country"
const stored = (k: string) => (typeof localStorage !== "undefined" && localStorage.getItem(k)) || ""

let current = stored(KEY) || "UGX"
let country = stored(COUNTRY_KEY) || "UG"
const MIN_KEY = "nf_min_amount"
let minAmount = Number(stored(MIN_KEY)) || 500

/** The smallest amount accepted anywhere money is entered (MIN_AMOUNT on the API). */
export const getMinAmount = () => minAmount

export const getCurrency = () => current
/** The app's country (APP_COUNTRY), ISO-2, e.g. "KE": phone fields default to it. */
export const getCountry = () => country
export const getCurrencyCountry = getCountry

/** "KES 1,500" */
export const money = (amount: number | string) =>
    `${current} ${Math.round(Number(amount) || 0).toLocaleString("en-US")}`

/** Problem with an entered amount, or null when it is fine. */
export const amountProblem = (amount: number | string, label = "Amount"): string | null => {
    const n = Number(String(amount).replace(/[^\d.]/g, ""))
    if (!n) return `${label} is required`
    if (n < minAmount) return `${label} must be at least ${money(minAmount)}`
    return null
}

/** Applies the API's market (APP_COUNTRY, MIN_AMOUNT); true when anything changed. */
export const setMarket = (m?: { currency?: string; country?: string; minAmount?: number }): boolean => {
    const cur = m?.currency?.trim().toUpperCase()
    const cty = m?.country?.trim().toUpperCase()
    let changed = false
    if (cur && cur !== current) { current = cur; localStorage.setItem(KEY, cur); changed = true }
    if (cty && cty !== country) { country = cty; localStorage.setItem(COUNTRY_KEY, cty); changed = true }
    const min = Number(m?.minAmount)
    if (min > 0 && min !== minAmount) { minAmount = min; localStorage.setItem(MIN_KEY, String(min)); changed = true }
    return changed
}
