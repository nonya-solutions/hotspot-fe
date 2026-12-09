import { create } from "zustand"
import { Get } from "../api/index"

export interface ReceiptLine {
    label: string
    value: string | number | null | undefined
    mono?: boolean
}

export interface Receipt {
    /** e.g. "Sale receipt", "Transaction receipt" */
    title: string
    /** Headline figure, e.g. "UGX 1,000" */
    amount?: string
    /** Small text under the amount, e.g. "Paid with Mobile Money" */
    amountCaption?: string
    lines: ReceiptLine[]
    /** Receipt number shown in the header, e.g. the voucher code */
    reference?: string
}

const esc = (v: unknown) =>
    String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string))

let businessName: string | null = null
export const loadBusiness = async () => {
    if (businessName !== null) return businessName
    try {
        const res = await Get<{ settings: Record<string, string> }>("settings")
        businessName = res.data?.settings?.["general.businessName"] || ""
    } catch {
        businessName = ""
    }
    return businessName
}

/** The receipt shown in the preview modal (null when closed). */
export const useReceiptPreview = create<{ receipt: Receipt | null; close: () => void }>(set => ({
    receipt: null,
    close: () => set({ receipt: null }),
}))

/**
 * Shows a till-style receipt (fits 80 mm paper and A4) in a preview
 * modal with a Print button, like the voucher preview. Only the given
 * lines are shown, so no database fields leak onto it.
 */
export function printReceipt(r: Receipt) {
    useReceiptPreview.setState({ receipt: r })
}

/** The business name printed at the top of every receipt. */
export const receiptBusinessName = loadBusiness

/** The receipt as a standalone HTML document (for the preview iframe). */
export function receiptHtml(r: Receipt, business: string) {
    const printed = new Date().toLocaleString(undefined, { year: "numeric", month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit" })
    const rows = r.lines
        .filter(l => l.value !== null && l.value !== undefined && String(l.value).trim() !== "")
        .map(l => `<div class="row"><span>${esc(l.label)}</span><b class="${l.mono ? "mono" : ""}">${esc(l.value)}</b></div>`)
        .join("")
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(r.title)}</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
html{color-scheme:light}
body{font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#111;background:#fff;padding:24px 16px}
.r{max-width:320px;margin:0 auto}
.head{text-align:center;padding-bottom:14px;border-bottom:1px dashed #bbb}
.biz{font-size:17px;font-weight:700}
.title{font-size:12px;color:#666;margin-top:4px;text-transform:uppercase;letter-spacing:.08em}
.ref{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px;color:#444;margin-top:6px}
.amt{text-align:center;padding:18px 0;border-bottom:1px dashed #bbb}
.amt b{display:block;font-size:26px;font-weight:700}
.amt span{font-size:12px;color:#666}
.lines{padding:12px 0;border-bottom:1px dashed #bbb}
.row{display:flex;justify-content:space-between;gap:16px;font-size:13px;padding:5px 0}
.row span{color:#666;white-space:nowrap}
.row b{font-weight:600;text-align:right;word-break:break-all}
.mono{font-family:ui-monospace,Menlo,Consolas,monospace}
.foot{text-align:center;font-size:11px;color:#888;padding-top:12px;line-height:1.6}
@media print{body{padding:0}@page{margin:8mm}}
</style></head><body><div class="r">
<div class="head">${business ? `<div class="biz">${esc(business)}</div>` : ""}<div class="title">${esc(r.title)}</div>${r.reference ? `<div class="ref">#${esc(r.reference)}</div>` : ""}</div>
${r.amount ? `<div class="amt"><b>${esc(r.amount)}</b>${r.amountCaption ? `<span>${esc(r.amountCaption)}</span>` : ""}</div>` : ""}
<div class="lines">${rows}</div>
<div class="foot">Printed ${esc(printed)}<br>Thank you</div>
</div></body></html>`
}
