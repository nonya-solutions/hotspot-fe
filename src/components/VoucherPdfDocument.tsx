import { Document, Page, View, Text, StyleSheet } from "@react-pdf/renderer"
import { Voucher } from "../pages/admin/vouchers"
import { formatUGX } from "./core"

/* Printed voucher sheet: 3 cards per row on A4, the code printed large
 * for typing on (or scanning into) the hotspot login page. Cards have no hard borders: a soft
 * tint and dashed cut guides only.
 */

const C = {
    ink: "#0b0f14",
    muted: "#5b6672",
    tint: "#f3f6f5",
    teal: "#1e8c78",
    tealLight: "#34c3a2",
    amber: "#f5b53f",
    cut: "#c9d1d6",
}

const styles = StyleSheet.create({
    page: { padding: 18, fontFamily: "Helvetica", backgroundColor: "#ffffff" },
    grid: { flexDirection: "row", flexWrap: "wrap" },
    // Dashed cut guides on the right/bottom edge of every card.
    cell: {
        width: "33.333%",
        padding: 6,
        borderRight: `0.75pt dashed ${C.cut}`,
        borderBottom: `0.75pt dashed ${C.cut}`,
    },
    card: { backgroundColor: C.tint, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 11 },
    head: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" },
    pkg: { fontSize: 11, fontFamily: "Helvetica-Bold", color: C.ink, maxWidth: 110 },
    price: { fontSize: 10, fontFamily: "Helvetica-Bold", color: C.teal },
    what: { fontSize: 8, color: C.muted, marginTop: 2 },
    code: { fontSize: 19, fontFamily: "Courier-Bold", color: C.ink, letterSpacing: 2, textAlign: "center", backgroundColor: "#ffffff", borderRadius: 7, paddingVertical: 5, marginTop: 7 },
    foot: { fontSize: 6.5, color: C.muted, marginTop: 5, textAlign: "center" },
})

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
}

interface VoucherPdfDocumentProps {
    vouchers: Voucher[]
    meta: VoucherPdfMeta
}

const priceOf = (v: Voucher, meta: VoucherPdfMeta) => {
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

/* Only what the customer needs: what they bought (package, price, how
 * long, how much data), the code, and which WiFi to join. */
export default function VoucherPdfDocument({ vouchers, meta }: VoucherPdfDocumentProps) {
    const business = (meta.business ?? "").trim()
    const howTo = business ? `Join ${business} WiFi and enter the code` : "Join the WiFi and enter the code"
    return (
        <Document>
            <Page size="A4" style={styles.page}>
                <View style={styles.grid}>
                    {vouchers.map(v => {
                        const what = [humanDuration(v.packageDuration), dataOf(v.packageData)].filter(Boolean).join(" · ")
                        const price = priceOf(v, meta)
                        return (
                            <View key={v.ID} style={styles.cell} wrap={false}>
                                <View style={styles.card}>
                                    <View style={styles.head}>
                                        <Text style={styles.pkg}>{v.package || meta.packageName || "WiFi voucher"}</Text>
                                        {price ? <Text style={styles.price}>{price}</Text> : null}
                                    </View>
                                    {what ? <Text style={styles.what}>{what}</Text> : null}
                                    <Text style={styles.code}>{v.username}</Text>
                                    <Text style={styles.foot}>{howTo}</Text>
                                </View>
                            </View>
                        )
                    })}
                </View>
            </Page>
        </Document>
    )
}
