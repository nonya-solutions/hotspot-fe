import { Document, Page, View, Text, StyleSheet, Svg, Path, Circle, G } from "@react-pdf/renderer"
import { Voucher } from "../pages/admin/vouchers"
import { formatUGX } from "./core"

/* Printed voucher sheet: 3 cards per row on A4, the code printed large
 * for typing on the hotspot login page. Cards have no hard borders: a soft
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
    card: {
        backgroundColor: C.tint,
        borderRadius: 10,
        paddingVertical: 12,
        paddingHorizontal: 12,
        alignItems: "center",
    },
    head: { flexDirection: "row", alignItems: "center", alignSelf: "stretch", justifyContent: "space-between", marginBottom: 10 },
    brandRow: { flexDirection: "row", alignItems: "center" },
    brandName: { fontSize: 9, fontFamily: "Helvetica-Bold", color: C.ink, marginLeft: 5, maxWidth: 88 },
    price: { fontSize: 9, fontFamily: "Helvetica-Bold", color: C.teal },
    codeLabel: { fontSize: 6.5, color: C.muted, letterSpacing: 1, marginTop: 9 },
    codeBig: { fontSize: 20, fontFamily: "Courier-Bold", color: C.ink, letterSpacing: 2, marginTop: 6, marginBottom: 4 },
    pkgRow: { flexDirection: "row", alignSelf: "stretch", justifyContent: "center", marginTop: 8 },
    pill: { fontSize: 7.5, color: C.ink, backgroundColor: "#ffffff", borderRadius: 999, paddingVertical: 3, paddingHorizontal: 8, marginHorizontal: 2 },
    foot: { fontSize: 6, color: C.muted, marginTop: 8, textAlign: "center" },
})

export interface VoucherPdfMeta {
    packageName: string
    packagePrice: string
    useCase: string
    format: string
    codeLength: number
    note: string
    generatedAt: string
}

interface VoucherPdfDocumentProps {
    vouchers: Voucher[]
    meta: VoucherPdfMeta
}

/** NonyFi WiFi mark. */
const Mark = () => (
    <Svg width={12} height={12} viewBox="0 0 48 48">
        <G transform="translate(0 -2.75)">
            <Path d="M9.86 21.86a20 20 0 0 1 28.28 0" stroke={C.teal} strokeWidth={6} strokeLinecap="round" fill="none" />
            <Path d="M16.22 28.22a11 11 0 0 1 15.56 0" stroke={C.tealLight} strokeWidth={6} strokeLinecap="round" fill="none" />
            <Circle cx={24} cy={36} r={4.5} fill={C.amber} />
        </G>
    </Svg>
)

const priceOf = (v: Voucher, meta: VoucherPdfMeta) => {
    const n = Number(v.packagePrice ?? meta.packagePrice)
    return n > 0 ? formatUGX(n) : ""
}

export default function VoucherPdfDocument({ vouchers, meta }: VoucherPdfDocumentProps) {
    return (
        <Document>
            <Page size="A4" style={styles.page}>
                <View style={styles.grid}>
                    {vouchers.map(v => {
                        const pkg = v.package || meta.packageName
                        const duration = v.packageDuration
                        const price = priceOf(v, meta)
                        return (
                            <View key={v.ID} style={styles.cell} wrap={false}>
                                <View style={styles.card}>
                                    <View style={styles.head}>
                                        <View style={styles.brandRow}>
                                            <Mark />
                                            <Text style={styles.brandName}>{pkg || "WiFi voucher"}</Text>
                                        </View>
                                        {price ? <Text style={styles.price}>{price}</Text> : null}
                                    </View>

                                    <Text style={styles.codeLabel}>JOIN THE WIFI, THEN ENTER CODE</Text>
                                    <Text style={styles.codeBig}>{v.username}</Text>

                                    {duration ? (
                                        <View style={styles.pkgRow}>
                                            <Text style={styles.pill}>{duration.toLowerCase()}</Text>
                                        </View>
                                    ) : null}

                                    <Text style={styles.foot}>Powered by NonyFi</Text>
                                </View>
                            </View>
                        )
                    })}
                </View>
            </Page>
        </Document>
    )
}
