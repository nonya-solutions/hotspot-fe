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

/** The smallest amount accepted anywhere money is entered. */
export const MIN_AMOUNT = 500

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
    if (n < MIN_AMOUNT) return `${label} must be at least ${money(MIN_AMOUNT)}`
    return null
}

/** Applies the API's market (APP_COUNTRY); true when anything changed. */
export const setMarket = (m?: { currency?: string; country?: string }): boolean => {
    const cur = m?.currency?.trim().toUpperCase()
    const cty = m?.country?.trim().toUpperCase()
    let changed = false
    if (cur && cur !== current) { current = cur; localStorage.setItem(KEY, cur); changed = true }
    if (cty && cty !== country) { country = cty; localStorage.setItem(COUNTRY_KEY, cty); changed = true }
    return changed
}
