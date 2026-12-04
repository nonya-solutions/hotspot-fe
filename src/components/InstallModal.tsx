import { useEffect, useState } from "react"
import { useLocation } from "react-router"
import { AnimatePresence, motion } from "framer-motion"
import { BellRingingIcon, DownloadSimpleIcon, ExportIcon, LightningIcon, PlusSquareIcon, WifiHighIcon, XIcon } from "@phosphor-icons/react"
import { LogoMark } from "./Logo"
import { isIOS, promptInstall, shouldOffer, snooze, useInstallAvailable } from "../pwa/install"
import { useAuthStore } from "../store/auth"

const PERKS = [
    { icon: LightningIcon, text: "Opens instantly, full screen" },
    { icon: BellRingingIcon, text: "Sales and payouts as they happen" },
    { icon: WifiHighIcon, text: "Works on a weak connection" },
]

/**
 * "Install NonyFi" - offered once someone is signed in and has used the
 * app for a little while (never on first paint), at most every two
 * weeks if dismissed. Android/desktop Chrome & Edge get the real install
 * dialog; iPhone/iPad get the Add to Home Screen steps.
 */
const InstallModal = () => {
    const signedIn = useAuthStore(s => Boolean(s.token))
    const { pathname } = useLocation()
    const available = useInstallAvailable()
    const [open, setOpen] = useState(false)
    const [busy, setBusy] = useState(false)
    const ios = isIOS()
    const inApp = /^\/(admin|agent|super)/.test(pathname)

    useEffect(() => {
        if (!signedIn || !inApp || open) return
        const t = setTimeout(() => { if (shouldOffer()) setOpen(true) }, 25_000)
        return () => clearTimeout(t)
    }, [signedIn, inApp, available, open])

    const close = () => { snooze(); setOpen(false) }

    const install = async () => {
        setBusy(true)
        try {
            await promptInstall()
        } finally {
            setBusy(false)
            setOpen(false)
        }
    }

    return (
        <AnimatePresence>
            {open && (
                <motion.div
                    className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-6"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={close}
                >
                    <motion.div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="install-title"
                        onClick={e => e.stopPropagation()}
                        initial={{ y: 40, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={{ y: 40, opacity: 0 }}
                        transition={{ type: "spring", damping: 26, stiffness: 300 }}
                        className="relative w-full sm:max-w-md bg-paper rounded-t-2xl sm:rounded-2xl p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl"
                    >
                        <button type="button" onClick={close} aria-label="Not now" className="absolute right-4 top-4 h-9 w-9 flex items-center justify-center rounded-lg text-text/50 hover:bg-text/[0.05]">
                            <XIcon size={18} />
                        </button>

                        <div className="flex items-center gap-4">
                            <div className="h-16 w-16 rounded-2xl bg-primary/10 flex items-center justify-center">
                                <LogoMark size={40} />
                            </div>
                            <div>
                                <h3 id="install-title" className="text-lg font-semibold">Install NonyFi</h3>
                                <p className="text-sm text-text/55">Your hotspot business, one tap away.</p>
                            </div>
                        </div>

                        <ul className="mt-5 flex flex-col gap-3">
                            {PERKS.map(p => (
                                <li key={p.text} className="flex items-center gap-3 text-sm">
                                    <span className="h-8 w-8 rounded-lg bg-text/[0.05] flex items-center justify-center shrink-0">
                                        <p.icon size={16} className="text-primary" />
                                    </span>
                                    {p.text}
                                </li>
                            ))}
                        </ul>

                        {ios && !available ? (
                            <ol className="mt-5 rounded-xl bg-text/[0.04] p-4 flex flex-col gap-3 text-sm">
                                <li className="flex items-center gap-3">
                                    <span className="h-6 w-6 rounded-full bg-primary text-paper text-xs font-semibold flex items-center justify-center">1</span>
                                    Tap <ExportIcon size={18} className="text-primary" aria-label="Share" /> Share in Safari's toolbar
                                </li>
                                <li className="flex items-center gap-3">
                                    <span className="h-6 w-6 rounded-full bg-primary text-paper text-xs font-semibold flex items-center justify-center">2</span>
                                    Choose <PlusSquareIcon size={18} className="text-primary" /> Add to Home Screen
                                </li>
                            </ol>
                        ) : null}

                        <div className="mt-6 flex gap-3">
                            <button type="button" onClick={close} className="h-12 flex-1 rounded-lg bg-text/[0.05] text-text/70">
                                Not now
                            </button>
                            {available ? (
                                <button type="button" onClick={install} disabled={busy} className="h-12 flex-[1.4] rounded-lg bg-primary text-paper font-medium flex items-center justify-center gap-2 disabled:opacity-70">
                                    <DownloadSimpleIcon size={18} /> Install app
                                </button>
                            ) : (
                                <button type="button" onClick={close} className="h-12 flex-[1.4] rounded-lg bg-primary text-paper font-medium">
                                    Got it
                                </button>
                            )}
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    )
}

export default InstallModal
