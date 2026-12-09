import { useEffect } from "react"
import { createPortal } from "react-dom"
import { LockSimpleIcon, XIcon } from "@phosphor-icons/react"
import { useBackToClose } from "../hooks/backClose"

/**
 * A payment provider's hosted page in a full-screen window with macOS-style
 * glass: the app behind is blurred, and the title and status bars are
 * translucent over the page. Full screen on phones, a large floating window
 * on desktop. "Open" continues in a new tab if the frame is blocked; the
 * status line keeps the payer informed while the page is up.
 */
const CheckoutWindow = ({ url, open, onClose, status }: { url: string; open: boolean; onClose: () => void; status?: string }) => {
    useBackToClose(open, onClose)
    useEffect(() => {
        if (!open) return
        const prev = document.body.style.overflow
        document.body.style.overflow = "hidden"
        const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose()
        window.addEventListener("keydown", onKey)
        return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey) }
    }, [open, onClose])

    if (!open) return null
    let host = "Payment"
    try { host = new URL(url).hostname } catch { /* keep default */ }

    // Always light: the provider's page is white, so the window matches it
    // in dark mode too and reads as one surface.
    const glass = "bg-white/75 backdrop-blur-2xl backdrop-saturate-150"

    return createPortal(
        <div className="fixed inset-0 z-[100] flex bg-scrim backdrop-blur-xl backdrop-saturate-150 md:p-6">
            <div role="dialog" aria-modal="true" aria-label="Payment" className="relative flex-1 flex flex-col overflow-hidden bg-white md:rounded-2xl md:shadow-2xl md:ring-1 md:ring-black/10 animate-[sheetin_.28s_cubic-bezier(.2,.8,.2,1)]">
                <div className={`absolute inset-x-0 top-0 z-10 flex items-center gap-3 px-3 border-b border-black/[0.08] text-[#1d1d1f] ${glass}`} style={{ paddingTop: "env(safe-area-inset-top)" }}>
                    <div className="h-12 flex-1 min-w-0 flex items-center gap-3">
                        <button type="button" onClick={onClose} aria-label="Close payment page" className="h-8 w-8 shrink-0 rounded-full flex items-center justify-center bg-black/[0.06] hover:bg-black/10">
                            <XIcon size={14} weight="bold" />
                        </button>
                        <div className="flex-1 min-w-0 flex items-center justify-center gap-1.5 text-[13px] font-semibold">
                            <LockSimpleIcon size={12} weight="fill" className="shrink-0 opacity-55" />
                            <span className="truncate">{host}</span>
                        </div>
                        <a href={url} target="_blank" rel="noopener noreferrer" className="shrink-0 h-8 px-3 rounded-full flex items-center text-xs font-medium text-[#1f8f5a] bg-[#4cc38a]/15 hover:bg-[#4cc38a]/25">Open</a>
                    </div>
                </div>
                <iframe
                    src={url}
                    title="Payment"
                    className="flex-1 w-full border-0 bg-white"
                    style={{ marginTop: "calc(3rem + env(safe-area-inset-top))", marginBottom: status ? "calc(2.5rem + env(safe-area-inset-bottom))" : undefined }}
                    allow="payment *"
                    sandbox="allow-forms allow-scripts allow-same-origin allow-popups"
                />
                {status && (
                    <p role="status" className={`absolute inset-x-0 bottom-0 m-0 px-4 pt-2.5 text-center text-[13px] text-[#3c3c43] border-t border-black/[0.08] ${glass}`} style={{ paddingBottom: "calc(10px + env(safe-area-inset-bottom))" }}>
                        {status}
                    </p>
                )}
            </div>
        </div>,
        document.body,
    )
}

export default CheckoutWindow
