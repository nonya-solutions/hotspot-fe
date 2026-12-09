import { useEffect, useState } from "react"
import { useLocation } from "react-router"
import { AnimatePresence, motion } from "framer-motion"
import { BellRingingIcon, DownloadSimpleIcon, ExportIcon, LightningIcon, PlusSquareIcon, WifiHighIcon, XIcon } from "@phosphor-icons/react"
import { LogoMark } from "./Logo"
import { isAndroid, isIOS, isStandalone, openInstalledApp, promptInstall, shouldOffer, snooze, useInstallAvailable, useInstalledApp } from "../pwa/install"
import Modal from "./Modal"
import { useAuthStore } from "../store/auth"

const PERKS = [
    { icon: LightningIcon, text: "Opens instantly, full screen" },
    { icon: BellRingingIcon, text: "Sales and payouts as they happen" },
    { icon: WifiHighIcon, text: "Works on a weak connection" },
]

/**
 * "Install NonyFi" - offered as soon as someone is signed in and the
 * browser allows installing, at most every two weeks if dismissed. Android/desktop Chrome & Edge get the real install
 * dialog; iPhone/iPad get the Add to Home Screen steps.
 */
const InstallModal = () => {
    const signedIn = useAuthStore(s => Boolean(s.token))
    const { pathname } = useLocation()
    const available = useInstallAvailable()
    const [open, setOpen] = useState(false)
    // Installed already, but this is the browser: switch to the app on
    // our own (Android allows it when the visit came from a tap, e.g. a
    // link or bookmark), once per tab. If the browser keeps us here, offer
    // it as one tap instead, on any page.
    const installedApp = useInstalledApp()
    const [openApp, setOpenApp] = useState(false)
    const [tried, setTried] = useState(false)
    const stillHere = (then: () => void) =>
        setTimeout(() => { if (document.visibilityState === "visible") then() }, 1500)
    useEffect(() => {
        if (!installedApp || isStandalone() || sessionStorage.getItem("nonyfi.openApp.dismissed")) return
        if (isAndroid() && !sessionStorage.getItem("nonyfi.openApp.auto")) {
            sessionStorage.setItem("nonyfi.openApp.auto", "1")
            if (openInstalledApp()) { stillHere(() => setOpenApp(true)); return }
        }
        setOpenApp(true)
    }, [installedApp])
    const dismissOpenApp = () => { sessionStorage.setItem("nonyfi.openApp.dismissed", "1"); setOpenApp(false) }
    const switchToApp = () => {
        if (openInstalledApp()) stillHere(() => setTried(true))
    }

    const [busy, setBusy] = useState(false)
    const ios = isIOS()
    const inApp = /^\/(admin|agent|super)/.test(pathname)

    // Offered as soon as the browser allows installing (no waiting).
    useEffect(() => {
        if (!signedIn || !inApp || open || installedApp) return
        if (shouldOffer()) setOpen(true)
    }, [signedIn, inApp, available, open, installedApp])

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

    if (openApp) {
        const android = isAndroid()
        return (
            <Modal open onClose={dismissOpenApp} position="bottom">
                <div className="flex flex-col gap-5 pb-1">
                    <div className="flex items-center gap-4">
                        <div className="h-14 w-14 rounded-2xl bg-primary/10 flex items-center justify-center shrink-0">
                            <LogoMark size={34} />
                        </div>
                        <div className="min-w-0">
                            <h3 className="text-lg font-semibold">Open the NonyFi app</h3>
                            <p className="text-sm text-text/55">
                                {android
                                    ? "It's installed on this phone: full screen, with notifications."
                                    : "It's installed on this computer. Click the \"Open in app\" icon at the right of the address bar."}
                            </p>
                        </div>
                    </div>
                    {tried && (
                        <p className="rounded-xl bg-text/[0.04] p-3 text-sm text-text/70">
                            Didn't switch? Tap <b>⋮</b> at the top of Chrome, then <b>Open in NonyFi</b>. Links to NonyFi from WhatsApp or SMS open the app directly.
                        </p>
                    )}
                    <div className="flex gap-3">
                        <button type="button" onClick={dismissOpenApp} className="h-12 flex-1 rounded-lg bg-text/[0.06] text-text/70">Stay in browser</button>
                        {android && (
                            <button type="button" onClick={switchToApp} className="h-12 flex-[1.4] rounded-lg bg-primary text-paper font-medium">
                                Open the app
                            </button>
                        )}
                    </div>
                </div>
            </Modal>
        )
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
