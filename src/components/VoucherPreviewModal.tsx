import { useEffect, useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { DownloadSimple, ShareNetwork } from "@phosphor-icons/react"
import Modal from "./Modal"
import { Get } from "../api/index"
import { loadBusiness } from "../utils/receipt"
import { notifyError } from "../utils/notify"
import { PER_PAGE, helpOf, howToUse, nameOf, priceOf, ribbonOf, supportNumbers, whatOf, type VoucherPdfMeta } from "../utils/voucherCard"
import type { Voucher } from "../pages/admin/vouchers"

export interface VoucherPreviewModalProps {
    open: boolean
    onClose: () => void
    vouchers: Voucher[]
    meta: VoucherPdfMeta
}

/** Enough to check a batch by eye; the file always has them all. */
const SHOWN = 120

// Filename is derived from the note (if any) so bulk downloads are easy to
// tell apart, otherwise falls back to a timestamped default.
const fileNameFor = (meta: VoucherPdfMeta) => {
    const base = meta.note && meta.note !== "N/A"
        ? meta.note.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")
        : "vouchers"
    const stamp = new Date().toISOString().slice(0, 10)
    return `${base || "vouchers"}-${stamp}.pdf`
}

const canShare = (file: File) => {
    try { return Boolean(navigator.canShare?.({ files: [file] })) } catch { return false }
}

const loadSupport = async () => {
    const res = await Get<{ settings: Record<string, string> }>("settings", { silent: true })
    // A refused request comes back as an answer, not an error.
    if (!res.data?.settings) throw new Error(res.msg || "settings not loaded")
    return supportNumbers(res.data.settings)
}

/** One card, as printed: always dark ink on white paper. */
const Card = ({ v, meta, howTo, help }: { v: Voucher; meta: VoucherPdfMeta; howTo: string; help: string }) => {
    const ribbon = ribbonOf(v)
    const what = whatOf(v)
    return (
        <div className="relative flex min-w-0 flex-col justify-between gap-1 overflow-hidden rounded-lg bg-[#f3f6f5] p-2.5">
            <div className="flex items-baseline justify-between gap-2 pr-6 text-xs font-bold">
                <span className="min-w-0 break-words text-[#0b0f14]">{nameOf(v, meta)}</span>
                <span className="shrink-0 text-[#1e8c78]">{priceOf(v, meta)}</span>
            </div>
            {what && <p className="text-[11px] text-[#5b6672]">{what}</p>}
            <p className="select-text break-all rounded-md bg-white px-1 py-1.5 text-center font-mono text-base font-bold tracking-wider text-[#0b0f14]">{v.username}</p>
            <p className="text-center text-[10px] leading-tight text-[#5b6672]">{howTo}</p>
            {help && <p className="text-center text-[10px] font-bold leading-tight text-[#0b0f14]">{help}</p>}
            {ribbon && (
                <span className="absolute -right-6 top-2.5 w-20 rotate-45 py-px text-center text-[7px] font-bold tracking-wide text-white" style={{ backgroundColor: ribbon.band }}>
                    {ribbon.label}
                </span>
            )}
        </div>
    )
}

/**
 * The vouchers as they will be printed, to download or share as a PDF.
 *
 * The cards are drawn in the page, not by showing the PDF: iPhones and most
 * Android browsers can't show a PDF inside a page. The PDF is made behind
 * them, ready before a button is pressed: phones only open the share sheet
 * straight from a tap, not after a wait.
 */
export default function VoucherPreviewModal({ open, onClose, vouchers, meta }: VoucherPreviewModalProps) {
    // The business name tells customers which WiFi to join.
    const business = useQuery({ queryKey: ["settings", "business-name"], queryFn: loadBusiness, staleTime: 10 * 60_000 })
    const name = meta.business ?? business.data
    // Read again each time, so a number just changed in Settings is the one printed.
    const support = useQuery({ queryKey: ["settings", "support-phones"], queryFn: loadSupport, enabled: open, staleTime: 0, gcTime: 0, retry: 1 })
    const waiting = (name === undefined && business.isLoading) || support.isLoading
    const full = useMemo(() => ({ ...meta, business: name ?? "", support: support.data }), [meta, name, support.data])

    const [made, setMade] = useState<{ file: File; url: string } | null>(null)
    const [failed, setFailed] = useState(false)
    const [attempt, setAttempt] = useState(0)

    useEffect(() => {
        if (!open || waiting) return
        let url = ""
        let gone = false
        setMade(null)
        setFailed(false)
        // The PDF maker is the app's largest part: downloaded only here.
        import("./VoucherPdfDocument")
            .then(m => m.voucherPdf(vouchers, full))
            .then(blob => {
                if (gone) return
                const file = new File([blob], fileNameFor(full), { type: "application/pdf" })
                url = URL.createObjectURL(file)
                setMade({ file, url })
            })
            .catch(() => { if (!gone) setFailed(true) })
        return () => {
            gone = true
            // Later, so a download that has just started isn't cut off.
            if (url) setTimeout(() => URL.revokeObjectURL(url), 60_000)
        }
    }, [open, waiting, vouchers, full, attempt])

    const share = async () => {
        if (!made) return
        try {
            await navigator.share({ files: [made.file], title: made.file.name })
        } catch (e) {
            // Closing the share sheet is not a problem to report.
            if (!(e instanceof DOMException && e.name === "AbortError")) notifyError("Couldn't open sharing. Download the PDF and send that instead.")
        }
    }

    const howTo = howToUse(full)
    const help = helpOf(full)
    const pages = Math.ceil(vouchers.length / PER_PAGE)
    const main = "flex items-center gap-2 h-11 px-4 rounded-lg bg-primary text-paper"

    return (
        <Modal
            open={open}
            onClose={onClose}
            position="center"
            className="w-full max-w-3xl h-[85dvh]"
            actions={
                <div className="flex flex-wrap gap-3 justify-end w-full">
                    <button type="button" onClick={onClose} className="h-11 px-4 rounded-lg text-text/70 hover:bg-pale bg-text/[0.04]">
                        Close
                    </button>
                    {failed ? (
                        <button type="button" onClick={() => setAttempt(n => n + 1)} className={main}>Try again</button>
                    ) : !made ? (
                        <button type="button" disabled className={`${main} opacity-50`}>Preparing PDF…</button>
                    ) : (
                        <>
                            {canShare(made.file) && (
                                <button type="button" onClick={share} className="flex items-center gap-2 h-11 px-4 rounded-lg bg-primary/10 text-primary">
                                    <ShareNetwork size={16} weight="fill" /> Share
                                </button>
                            )}
                            <a href={made.url} download={made.file.name} className={main}>
                                <DownloadSimple size={16} weight="fill" /> Download
                            </a>
                        </>
                    )}
                </div>
            }
        >
            <div className="flex flex-col gap-3 p-1">
                <p className="text-sm text-text/60">
                    {vouchers.length} voucher{vouchers.length === 1 ? "" : "s"} · prints on {pages} A4 page{pages === 1 ? "" : "s"}
                </p>
                {failed && <p role="alert" className="text-sm text-danger">The PDF couldn't be made. Check your connection, then try again.</p>}
                {support.isError && <p role="alert" className="text-sm text-danger">Your support numbers couldn't be loaded, so they aren't on these vouchers. Close this and open it again to retry.</p>}
                <div className="grid grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-3 gap-2 rounded-lg bg-white p-2">
                    {vouchers.slice(0, SHOWN).map((v, i) => <Card key={v.ID ?? i} v={v} meta={full} howTo={howTo} help={help} />)}
                </div>
                {vouchers.length > SHOWN && (
                    <p className="text-center text-sm text-text/60">and {vouchers.length - SHOWN} more in the PDF</p>
                )}
            </div>
        </Modal>
    )
}
