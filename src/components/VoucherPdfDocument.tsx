import { Document, Page, View, Text, StyleSheet, Svg, Path, Rect, Circle, G } from "@react-pdf/renderer"
import QRCode from "qrcode"
import { Voucher } from "../pages/admin/vouchers"
import { formatUGX } from "./core"

/* Printed voucher sheet: 3 cards per row on A4, each with a scannable QR.
 *
 * The QR holds the voucher's scan-to-connect link (connectUrl from the API,
 * see vouchers.ConnectURL): scanned with the phone's normal camera while
 * on the WiFi, it opens the router's login page and logs straight in. The
 * code stays printed large underneath for typing, which is what Android
 * phones with mobile data on will need (their browser does not use the
 * WiFi until the hotspot sign-in is done).
 *
 * Cards have no hard borders: a soft tint and dashed cut guides only. The
 * QR is pure black on white with a quiet zone, the most reliable for
 * cameras on cheap printers.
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
    qrWrap: { backgroundColor: "#ffffff", borderRadius: 8, padding: 6 },
    scanHint: { fontSize: 7, color: C.muted, marginTop: 6, textAlign: "center" },
    codeLabel: { fontSize: 6.5, color: C.muted, letterSpacing: 1, marginTop: 9 },
    code: { fontSize: 15, fontFamily: "Courier-Bold", color: C.ink, letterSpacing: 1.5, marginTop: 2 },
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

/** Same default as the API's vouchers.ConnectHost, for vouchers loaded before connectUrl existed. */
const connectUrlFor = (v: Voucher) =>
    v.connectUrl || `http://wifi.login/login?v=${encodeURIComponent(v.username.trim().toLowerCase())}`

/** The QR's dark modules as one SVG path (react-pdf has no canvas). */
const qrPath = (text: string) => {
    const qr = QRCode.create(text, { errorCorrectionLevel: "M" })
    const size = qr.modules.size
    let d = ""
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            if (qr.modules.get(x, y)) d += `M${x} ${y}h1v1h-1z`
        }
    }
    return { d, size }
}

const QR = ({ text, size }: { text: string; size: number }) => {
    const { d, size: n } = qrPath(text)
    const quiet = 2
    return (
        <Svg width={size} height={size} viewBox={`${-quiet} ${-quiet} ${n + quiet * 2} ${n + quiet * 2}`}>
            <Rect x={-quiet} y={-quiet} width={n + quiet * 2} height={n + quiet * 2} fill="#ffffff" />
            <Path d={d} fill="#000000" />
        </Svg>
    )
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

                                    <View style={styles.qrWrap}>
                                        <QR text={connectUrlFor(v)} size={92} />
                                    </View>
                                    <Text style={styles.scanHint}>Join the WiFi, then scan with your camera</Text>

                                    <Text style={styles.codeLabel}>OR ENTER CODE</Text>
                                    <Text style={styles.code}>{v.username}</Text>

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
