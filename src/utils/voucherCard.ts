import type { Voucher } from "../pages/admin/vouchers"
import { formatUGX } from "../components/core"

/* What a voucher card says: shared by the printed sheet (VoucherPdfDocument)
 * and its preview on screen (VoucherPreviewModal), so they always agree. */

/** 5 x 12 cards on an A4 page. */
export const PER_PAGE = 60

export interface VoucherPdfMeta {
    packageName: string
    packagePrice: string
    useCase: string
    format: string
    codeLength: number
    note: string
    generatedAt: string
    /** The business name: tells the customer which WiFi to join. */
    business?: string
    /** The owner's support numbers (Settings), ready to show. */
    support?: string[]
}

// Status ribbon: [band, darker edge] per voucher state.
const RIBBON: Record<string, { label: string; band: string; edge: string }> = {
    PROVISIONED: { label: "UNUSED", band: "#0284c7", edge: "#075985" },
    USED: { label: "IN USE", band: "#1e8c78", edge: "#13594c" },
    EXPIRED: { label: "EXPIRED", band: "#d97706", edge: "#92400e" },
    DEACTIVATED: { label: "DISABLED", band: "#b91c1c", edge: "#7f1d1d" },
}

export const ribbonOf = (v: Voucher) =>
    RIBBON[v.disabled ? "DEACTIVATED" : String(v.status ?? "PROVISIONED").toUpperCase()]

export const nameOf = (v: Voucher, meta: VoucherPdfMeta) => v.package || meta.packageName || "WiFi voucher"

export const priceOf = (v: Voucher, meta: VoucherPdfMeta) => {
    const n = Number(v.packagePrice ?? meta.packagePrice)
    return n > 0 ? formatUGX(n) : ""
}

/** "24 HRS" -> "24 hours", "1 DAYS" -> "1 day", "30 MINS" -> "30 minutes". */
const humanDuration = (raw?: string) => {
    const m = (raw ?? "").trim().match(/^(\d+)\s*(HRS?|HOURS?|MINS?|MINUTES?|DAYS?)$/i)
    if (!m) return (raw ?? "").trim().toLowerCase()
    const n = Number(m[1])
    const u = m[2].toUpperCase()
    const unit = u.startsWith("H") ? "hour" : u.startsWith("M") ? "minute" : "day"
    return `${n} ${unit}${n === 1 ? "" : "s"}`
}

/** "1GB" -> "1 GB"; nothing for unlimited. */
const dataOf = (raw?: string) => {
    const t = (raw ?? "").trim()
    if (!t || /^(0|unlimited|none|-)$/i.test(t)) return ""
    return t.replace(/^(\d+(?:\.\d+)?)\s*([a-z]+)$/i, (_, n: string, u: string) => `${n} ${u.toUpperCase()}`)
}

/** "24 hours · 1 GB" */
export const whatOf = (v: Voucher) => [humanDuration(v.packageDuration), dataOf(v.packageData)].filter(Boolean).join(" · ")

/** The owner's support numbers as customers dial them (+256775000222: 0775 000222), no blanks or repeats. */
export const supportNumbers = (settings?: Record<string, string>) => {
    const shown = [settings?.["general.supportPhone"], settings?.["general.supportPhone2"]]
        .map(p => (p ?? "").replace(/\s/g, "").replace(/^\+256(\d{3})(\d{6})$/, "0$1 $2"))
        .filter(Boolean)
    return [...new Set(shown)]
}

/** "Help: 0775 000222 / 0772 000333"; nothing when the owner has no support number. */
export const helpOf = (meta: VoucherPdfMeta) => (meta.support?.length ? `Help: ${meta.support.join(" / ")}` : "")

export const howToUse = (meta: VoucherPdfMeta) => {
    const business = (meta.business ?? "").trim()
    return business ? `Join ${business} WiFi and enter the code` : "Join the WiFi and enter the code"
}
