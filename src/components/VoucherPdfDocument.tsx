import { Document, Page, View, Text, StyleSheet, pdf } from "@react-pdf/renderer"
import type { Voucher } from "../pages/admin/vouchers"
import { helpOf, howToUse, nameOf, priceOf, ribbonOf, whatOf, type VoucherPdfMeta } from "../utils/voucherCard"

/* Printed voucher sheet: 5 x 12 = 60 cards per A4 page, the code printed
 * large enough to type on (or scan into) the hotspot login page. Cards have
 * no hard borders: a soft tint and dashed cut guides only. Each card wears
 * a small diagonal status ribbon in its top-right corner (same colours as
 * the vouchers page); edge strips stand in for the on-screen satin shadow.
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

// A4 is 595.28 x 841.89pt; with 18pt page padding that leaves ~806pt of
// height, so 12 rows of 67pt fill the page exactly.
const PAGE_PAD = 18
const CELL_H = 67

const styles = StyleSheet.create({
    page: { padding: PAGE_PAD, fontFamily: "Helvetica", backgroundColor: "#ffffff" },
    grid: { flexDirection: "row", flexWrap: "wrap" },
    // Dashed cut guides on the right/bottom edge of every card.
    cell: {
        width: "20%",
        height: CELL_H,
        padding: 3,
        borderRight: `0.5pt dashed ${C.cut}`,
        borderBottom: `0.5pt dashed ${C.cut}`,
    },
    card: { flex: 1, position: "relative", backgroundColor: C.tint, borderRadius: 6, paddingVertical: 3, paddingHorizontal: 5, justifyContent: "space-between" },
    // paddingRight keeps the price clear of the ribbon
    head: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", paddingRight: 13 },
    ribbonBox: { position: "absolute", top: 0, right: 0, width: 26, height: 26, overflow: "hidden", borderTopRightRadius: 6 },
    // 40 x 7pt band centred 8pt in from the corner, turned 45deg
    ribbon: { position: "absolute", top: 4.5, right: -12, width: 40, height: 7, transform: "rotate(45deg)", justifyContent: "center" },
    ribbonEdge: { position: "absolute", left: 0, right: 0, height: 0.8 },
    ribbonText: { fontSize: 3.6, fontFamily: "Helvetica-Bold", color: "#ffffff", letterSpacing: 0.4, textAlign: "center" },
    pkg: { fontSize: 7, fontFamily: "Helvetica-Bold", color: C.ink, maxWidth: 62 },
    price: { fontSize: 6.5, fontFamily: "Helvetica-Bold", color: C.teal },
    what: { fontSize: 5.5, color: C.muted, marginTop: 1 },
    code: { fontSize: 11, fontFamily: "Courier-Bold", color: C.ink, letterSpacing: 1, textAlign: "center", backgroundColor: "#ffffff", borderRadius: 4, paddingVertical: 2, marginTop: 2 },
    foot: { fontSize: 4.5, color: C.muted, marginTop: 2, textAlign: "center" },
    help: { fontSize: 4.5, fontFamily: "Helvetica-Bold", color: C.ink, marginTop: 1, textAlign: "center" },
})

interface VoucherPdfDocumentProps {
    vouchers: Voucher[]
    meta: VoucherPdfMeta
}

const StatusRibbon = ({ v }: { v: Voucher }) => {
    const r = ribbonOf(v)
    if (!r) return null
    return (
        <View style={styles.ribbonBox}>
            <View style={[styles.ribbon, { backgroundColor: r.band }]}>
                <View style={[styles.ribbonEdge, { top: 0, backgroundColor: r.edge }]} />
                <Text style={styles.ribbonText}>{r.label}</Text>
                <View style={[styles.ribbonEdge, { bottom: 0, backgroundColor: r.edge }]} />
            </View>
        </View>
    )
}

/* Only what the customer needs: what they bought (package, price, how
 * long, how much data), the code, which WiFi to join, and who to call. */
function VoucherPdfDocument({ vouchers, meta }: VoucherPdfDocumentProps) {
    const howTo = howToUse(meta)
    const help = helpOf(meta)
    return (
        <Document>
            <Page size="A4" style={styles.page}>
                <View style={styles.grid}>
                    {vouchers.map(v => {
                        const what = whatOf(v)
                        const price = priceOf(v, meta)
                        return (
                            <View key={v.ID} style={styles.cell} wrap={false}>
                                <View style={styles.card}>
                                    <View style={styles.head}>
                                        <Text style={styles.pkg}>{nameOf(v, meta)}</Text>
                                        {price ? <Text style={styles.price}>{price}</Text> : null}
                                    </View>
                                    {what ? <Text style={styles.what}>{what}</Text> : null}
                                    <Text style={styles.code}>{v.username}</Text>
                                    <Text style={styles.foot}>{howTo}</Text>
                                    {help ? <Text style={styles.help}>{help}</Text> : null}
                                    {/* last, so it paints over the card */}
                                    <StatusRibbon v={v} />
                                </View>
                            </View>
                        )
                    })}
                </View>
            </Page>
        </Document>
    )
}

/** The sheet as a PDF file. */
export const voucherPdf = (vouchers: Voucher[], meta: VoucherPdfMeta): Promise<Blob> =>
    pdf(<VoucherPdfDocument vouchers={vouchers} meta={meta} />).toBlob()
