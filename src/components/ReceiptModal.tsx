import { useEffect, useRef, useState } from "react"
import { PrinterIcon } from "@phosphor-icons/react"
import Modal from "./Modal"
import { receiptBusinessName, receiptHtml, useReceiptPreview } from "../utils/receipt"

/**
 * Receipt preview, mounted once in App. printReceipt() opens it; the
 * receipt renders in an iframe so Print sends only the receipt.
 */
const ReceiptModal = () => {
    const { receipt, close } = useReceiptPreview()
    const frame = useRef<HTMLIFrameElement>(null)
    const [business, setBusiness] = useState<string | null>(null)

    useEffect(() => {
        if (receipt && business === null) receiptBusinessName().then(setBusiness)
    }, [receipt, business])

    const ready = receipt && business !== null

    return (
        <Modal
            open={Boolean(receipt)}
            onClose={close}
            position="center"
            className="w-full max-w-md h-[85vh]"
            actions={
                <div className="flex gap-3 justify-end w-full">
                    <button type="button" onClick={close} className="h-11 px-5 rounded-lg text-text/70 hover:bg-pale bg-text/[0.04]">
                        Close
                    </button>
                    <button
                        type="button"
                        disabled={!ready}
                        onClick={() => frame.current?.contentWindow?.print()}
                        className="flex items-center gap-2 h-11 px-5 rounded-lg bg-primary text-paper disabled:opacity-50"
                    >
                        <PrinterIcon size={16} weight="fill" />
                        Print
                    </button>
                </div>
            }
        >
            <div className="h-full rounded-lg overflow-hidden bg-white">
                {ready && (
                    <iframe
                        ref={frame}
                        title={receipt.title}
                        srcDoc={receiptHtml(receipt, business)}
                        className="w-full h-full border-0"
                    />
                )}
            </div>
        </Modal>
    )
}

export default ReceiptModal
