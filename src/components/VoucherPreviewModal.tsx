import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { loadBusiness } from "../utils/receipt"
import { PDFDownloadLink, PDFViewer, pdf } from "@react-pdf/renderer"
import { DownloadSimple } from "@phosphor-icons/react"
import Modal from "./Modal"
import VoucherPdfDocument, { VoucherPdfMeta } from "./VoucherPdfDocument"
import { Voucher } from "../pages/admin/vouchers"

export interface VoucherPreviewModalProps {
    open: boolean
    onClose: () => void
    vouchers: Voucher[]
    meta: VoucherPdfMeta
}

// Filename is derived from the note (if any) so bulk downloads are easy to
// tell apart, otherwise falls back to a timestamped default.
const fileNameFor = (meta: VoucherPdfMeta) => {
    const base = meta.note && meta.note !== "N/A"
        ? meta.note.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")
        : "vouchers"
    const stamp = new Date().toISOString().slice(0, 10)
    return `${base || "vouchers"}-${stamp}.pdf`
}

export default function VoucherPreviewModal({ open, onClose, vouchers, meta }: VoucherPreviewModalProps) {
    // The business name tells customers which WiFi to join.
    const business = useQuery({ queryKey: ["settings", "business-name"], queryFn: loadBusiness, staleTime: 10 * 60_000 }).data
    const full = useMemo(() => ({ ...meta, business: meta.business ?? business ?? "" }), [meta, business])
    const doc = useMemo(() => <VoucherPdfDocument vouchers={vouchers} meta={full} />, [vouchers, full])
    const fileName = useMemo(() => fileNameFor(meta), [meta])

    return (
        <Modal
            open={open}
            onClose={onClose}
            position="center"
            className="w-full max-w-3xl h-[85vh]"
            actions={
                <div className="flex gap-3 justify-end w-full">
                    <button type="button" onClick={onClose} className="h-11 px-5 rounded-lg text-text/70 hover:bg-pale bg-text/[0.04]">
                        Close
                    </button>
                    <PDFDownloadLink document={doc} fileName={fileName}>
                        {({ loading }) => (
                            <button
                                type="button"
                                disabled={loading}
                                className="flex items-center gap-2 h-11 px-5 rounded-lg bg-primary text-paper disabled:opacity-50"
                            >
                                <DownloadSimple size={16} weight="fill" />
                                {loading ? "Preparing…" : "Download PDF"}
                            </button>
                        )}
                    </PDFDownloadLink>
                </div>
            }
        >
            {/* Modal headers/titles removed completely as requested */}
            <div className="flex flex-col p-1 h-full">
                <div className="flex-1 min-h-0 rounded-lg overflow-hidden bg-text/[0.04]">
                    <PDFViewer width="100%" height="100%" showToolbar={false}>
                        {doc}
                    </PDFViewer>
                </div>
            </div>
        </Modal>
    )
}

/**
 * Builds a Blob URL for the voucher PDF outside of React, for callers that
 * want to trigger a download programmatically (e.g. auto-download on
 * success) instead of via PDFDownloadLink.
 */
export async function voucherPdfBlobUrl(vouchers: Voucher[], meta: VoucherPdfMeta) {
    const business = meta.business ?? await loadBusiness()
    const blob = await pdf(<VoucherPdfDocument vouchers={vouchers} meta={{ ...meta, business }} />).toBlob()
    return URL.createObjectURL(blob)
}