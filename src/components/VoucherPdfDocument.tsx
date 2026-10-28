import { Document, Page, View, Text, StyleSheet, Svg, Path } from "@react-pdf/renderer"
import { Voucher } from "../pages/admin/vouchers"
import { formatUGX } from "./core"

const styles = StyleSheet.create({
    page: {
        padding: 16,
        fontFamily: "Helvetica",
    },
    grid: {
        flexDirection: "row",
        flexWrap: "wrap",
        borderTop: "1pt solid #000",
        borderLeft: "1pt solid #000",
    },
    cell: {
        width: "20%", // 5 columns
        borderRight: "1pt solid #000",
        borderBottom: "1pt solid #000",
        padding: 8,
        alignItems: "center",
        justifyContent: "flex-start",
    },
    codeBox: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        border: "1pt solid #000",
        width: "100%",
        paddingVertical: 6,
        marginBottom: 6,
    },
    icon: {
        width: 14,
        height: 14,
        marginRight: 6,
    },
    codeText: {
        fontSize: 12,
        fontFamily: "Helvetica-Bold",
        fontWeight: 700,
    },
    detailText: {
        fontSize: 9,
        color: "#000",
        textAlign: "center",
        marginBottom: 2,
    }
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

// Custom icon mimicking the screenshot's user/key graphic
const UserKeyIcon = () => (
    <Svg viewBox="0 0 24 24" style={styles.icon}>
        <Path
            d="M9 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4zm12.5-3.51l-4.51 4.51h-2.83v-2.83l4.51-4.51c.39-.39 1.02-.39 1.41 0l1.42 1.42c.39.39.39 1.02 0 1.41z"
            fill="#000"
        />
    </Svg>
)

export default function VoucherPdfDocument({ vouchers, meta }: VoucherPdfDocumentProps) {

    return (
        <Document>
            <Page size="A4" style={styles.page}>
                <View style={styles.grid}>
                    {vouchers.map(v => (
                        <View key={v.ID} style={styles.cell} wrap={false}>
                            <View style={styles.codeBox}>
                                <UserKeyIcon />
                                <Text style={styles.codeText}>{v.username}</Text>
                            </View>
                            {/* Dynamically map to your package specifics or fallback to screenshot defaults */}
                            <Text style={styles.detailText}>{meta.packageName || "24 Hours"}</Text>
                            <Text style={styles.detailText}>{formatUGX(Number(v?.packagePrice) || 0) || "not found"}</Text>
                        </View>
                    ))}
                </View>
            </Page>
        </Document>
    )
}