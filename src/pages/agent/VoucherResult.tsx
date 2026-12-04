import { useEffect, useState } from "react"
import QRCode from "qrcode"
import { CheckCircleIcon, CheckIcon, CopyIcon, WhatsappLogoIcon } from "@phosphor-icons/react"
import { SoldVoucher, money, whatsappLink } from "../../api/agent"

/** The sold voucher, big and shareable: code, QR, copy, WhatsApp. */
const VoucherResult = ({ voucher, business, onAnother }: { voucher: SoldVoucher; business?: string; onAnother?: () => void }) => {
    const [qr, setQr] = useState("")
    const [copied, setCopied] = useState(false)

    useEffect(() => {
        const target = voucher.connectUrl || voucher.code
        QRCode.toDataURL(target, { margin: 1, width: 360, errorCorrectionLevel: "M" })
            .then(setQr)
            .catch(() => setQr(""))
    }, [voucher.connectUrl, voucher.code])

    const message =
        `Your ${business ? `${business} ` : ""}WiFi voucher\n\n` +
        `Code: ${voucher.code}\n` +
        `Package: ${voucher.package}${voucher.duration ? ` (${voucher.duration})` : ""}\n` +
        (voucher.connectUrl ? `Connect: ${voucher.connectUrl}\n` : "") +
        `\nJoin the WiFi, open any page and enter the code.`

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(voucher.code)
            setCopied(true)
            setTimeout(() => setCopied(false), 1500)
        } catch {
            /* selectable anyway */
        }
    }

    return (
        <div className="bg-paper rounded-xl p-5 sm:p-6 flex flex-col items-center gap-5 text-center">
            <div className="flex items-center gap-2 text-primary text-sm font-medium">
                <CheckCircleIcon size={20} weight="fill" /> Sold · {money(voucher.price, voucher.currency)}
            </div>
            <div>
                <p className="text-xs text-text/45 mb-1">Voucher code</p>
                <p className="font-mono text-4xl sm:text-5xl font-bold tracking-[0.12em] select-all">{voucher.code}</p>
                <p className="text-sm text-text/55 mt-2">
                    {voucher.package}
                    {voucher.duration ? ` · ${voucher.duration}` : ""}
                    {voucher.payerName ? ` · ${voucher.payerName}` : ""}
                </p>
            </div>
            {qr && <img src={qr} alt="Scan to connect" className="w-44 h-44 rounded-lg bg-white p-2" />}
            <div className="grid grid-cols-2 gap-3 w-full max-w-sm">
                <button type="button" onClick={copy} className="h-12 rounded-lg flex items-center justify-center gap-2 bg-text/[0.06] hover:bg-text/10">
                    {copied ? <CheckIcon size={18} className="text-primary" /> : <CopyIcon size={18} />} Copy code
                </button>
                <a
                    href={whatsappLink(message, voucher.phone)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-12 rounded-lg flex items-center justify-center gap-2 bg-[#25D366] text-[#06130d] font-medium"
                >
                    <WhatsappLogoIcon size={18} weight="fill" /> WhatsApp
                </a>
            </div>
            {onAnother && (
                <button type="button" onClick={onAnother} className="h-12 w-full max-w-sm rounded-lg bg-primary text-paper font-medium">
                    Sell another
                </button>
            )}
        </div>
    )
}

export default VoucherResult
