import { getCurrency } from "./currency"
/** Payout fee helpers mirroring the API (modules/policy + disbursement). */

export interface FeeBand {
    min: number
    max: number
    fee: number
}

export const parseBands = (raw?: string): FeeBand[] => {
    try {
        const v = JSON.parse(raw || "[]")
        return Array.isArray(v) ? [...v].sort((a, b) => a.min - b.min) : []
    } catch {
        return []
    }
}

export const bandFee = (bands: FeeBand[], amount: number): number | null => {
    const b = bands.find(x => amount >= x.min && amount <= x.max)
    return b ? b.fee : null
}

/** Fee for a payout, or null when no band covers the amount. */
export const payoutFee = (
    values: Record<string, string> | undefined,
    destination: "Mobile Money" | "Bank Transfer" | string,
    amount: number,
): number | null => {
    if (!values || !amount) return null
    if (destination === "Bank Transfer") return Number(values["disbursements.bankTransferFee"] || 0)
    const pct = values["disbursements.mobileMoneyFeePercent"]
    if (pct) return Math.round((amount * Number(pct)) / 100)
    return bandFee(parseBands(values["disbursements.mobileMoneyFeeBands"]), amount)
}

/** "UGX 350 – 25,000" range of a band table. */
export const bandRange = (raw?: string) => {
    const bands = parseBands(raw)
    if (!bands.length) return ""
    const fees = bands.map(b => b.fee)
    return `${getCurrency()} ${Math.min(...fees).toLocaleString()} – ${Math.max(...fees).toLocaleString()}`
}
