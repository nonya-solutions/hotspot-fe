import { XIcon } from "@phosphor-icons/react"
import { AnimatePresence, motion } from "framer-motion"
import { HTMLAttributes, ReactNode, useRef } from "react"
import { createPortal } from "react-dom"
import { useBackToClose } from "../hooks/backClose"

export interface ModalProps extends HTMLAttributes<HTMLDivElement> {
    open?: boolean
    position?: "center" | "right" | "left" | "bottom"
    actions?: ReactNode
    onClose?: () => void
}

const Modal = ({ position = "center", onClose, children, className, open, actions }: ModalProps) => {

    const overlayRef = useRef(null)
    useBackToClose(open, onClose)
    // const { mode } = useThemeStore()

    // const handleClose = (e: React.MouseEvent<HTMLDivElement, MouseEvent>) => {
    //   if (e.currentTarget == overlayRef.current) {
    //     onClose()
    //   }
    // }

    const handleClose = (e: React.PointerEvent<HTMLDivElement>) => {
        if (e.target === e.currentTarget) {
            if (onClose) {
                onClose?.()
            }
        }
    }

    const overlayTransition = { duration: 0.22, ease: [0.22, 1, 0.36, 1] as const }
    const sheetTransition = { duration: 0.26, ease: [0.22, 1, 0.36, 1] as const }

    // Scroll areas below use -m-1 p-1: room for field focus rings, which overflow would clip.
    const overlayStyles = "bg-scrim backdrop-blur-md backdrop-saturate-150"

    const content = (
        <AnimatePresence>
            {open &&
                <motion.div
                    key="modal-overlay"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={overlayTransition}
                    onPointerDown={handleClose}
                    ref={overlayRef}
                    className={`fixed inset-0 z-50 flex ${overlayStyles} ${position === "right" ? "items-stretch justify-end" : position === "left" ? "items-stretch justify-start" : position === "bottom" ? "items-end justify-center" : "items-center justify-center"}`}>

                    {/* content  */}
                    {
                        position === "bottom"
                            ?
                            // bottom sheet (phones): slides up, closes by tapping outside
                            <motion.div
                                key="modal-bottom-sheet"
                                initial={{ y: "100%" }}
                                animate={{ y: 0 }}
                                exit={{ y: "100%" }}
                                transition={{ type: "tween", duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                                drag="y"
                                dragConstraints={{ top: 0, bottom: 0 }}
                                dragElastic={{ top: 0, bottom: 0.6 }}
                                onDragEnd={(_, info) => { if (info.offset.y > 80 || info.velocity.y > 500) onClose?.() }}
                                onClick={(e) => e.stopPropagation()}
                                className={`w-full max-w-lg max-h-[85dvh] flex flex-col rounded-t-2xl bg-overlay shadow-2xl ring-1 ring-text/[0.06] px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] ${className ?? ""}`}
                            >
                                {/* drag handle */}
                                <div className="flex justify-center py-2 shrink-0 cursor-grab active:cursor-grabbing" aria-hidden>
                                    <span className="h-1.5 w-10 rounded-full bg-text/20" />
                                </div>
                                <div className="flex-grow overflow-y-auto min-h-0 -m-1 p-1">
                                    {children}
                                </div>
                                {actions && (
                                    <div className="shrink-0 mt-5 gap-3 flex flex-wrap justify-end">
                                        {actions}
                                    </div>
                                )}
                            </motion.div>
                            :
                        position == "center"
                            ?
                            // center modal
                            <motion.div
                                key="modal-center-sheet"
                                initial={{ y: -20, opacity: 0 }}
                                animate={{ y: 0, opacity: 1 }}
                                exit={{ y: 28, opacity: 0 }}
                                transition={sheetTransition}
                                onClick={(e) => e.stopPropagation()}
                                className={`bg-overlay/85 backdrop-blur-2xl backdrop-saturate-150 shadow-2xl ring-1 ring-text/[0.06] mx-3 sm:mx-4 w-[min(100%,28rem)] sm:w-[min(92vw,36rem)] md:w-[min(40vw,42rem)] max-h-[90vh] rounded-xl p-4 sm:p-6 flex flex-col ${className ?? ""}`}
                            >

                                {/* header - fixed at top, not scrollable */}
                                {
                                    onClose && <div className="flex mb-6 items-center justify-end shrink-0">
                                        <button onClick={onClose} aria-label="Close" className="-m-2.5 h-11 w-11 flex items-center justify-center rounded-lg text-text/70 hover:bg-text/5 active:bg-text/[0.08]">
                                            <XIcon size={18} />
                                        </button>
                                    </div>
                                }

                                {/* content - scrollable */}
                                <div className="flex-grow overflow-auto min-h-0 -m-1 p-1">
                                    {children}
                                </div>

                                {/* actions - fixed at bottom, not scrollable */}
                                {actions && (
                                    <div className="shrink-0 mt-5 gap-3 flex flex-wrap justify-end">
                                        {actions}
                                    </div>
                                )}

                            </motion.div>

                            :
                            // right or left sheet
                            <motion.div
                                key="modal-right-sheet"
                                initial={{ x: position === "left" ? "-18%" : "18%" }}
                                animate={{ x: 0 }}
                                exit={{ x: position === "left" ? "-100%" : "100%" }}
                                transition={{ type: "tween", duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                                onClick={(e) => e.stopPropagation()}
                                className={`h-full max-h-dvh w-full max-w-full flex flex-col bg-overlay/85 backdrop-blur-2xl backdrop-saturate-150 shadow-2xl ring-1 ring-text/[0.06] p-4 sm:p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] md:max-w-xl sm:max-w-lg ${className ?? ""}`}
                            >
                                {/* header - fixed at top, not scrollable */}
                                <div className="flex mb-6 items-center justify-end shrink-0">
                                    <button onClick={onClose} aria-label="Close" className="-m-2.5 h-11 w-11 flex items-center justify-center rounded-lg text-text/70 hover:bg-text/5 active:bg-text/[0.08]">
                                        <XIcon size={18} />
                                    </button>
                                </div>

                                {/* content - scrollable */}
                                <div className="flex-grow overflow-y-auto min-h-0 -m-1 p-1">
                                    {children}
                                </div>

                                {/* actions - fixed at bottom, not scrollable */}
                                {actions && (
                                    <div className="shrink-0 mt-5 gap-3 flex flex-wrap justify-end">
                                        {actions}
                                    </div>
                                )}
                            </motion.div>
                    }

                </motion.div>
            }
        </AnimatePresence>
    )

    if (typeof document === "undefined") return null
    return createPortal(content, document.body)
}

export default Modal