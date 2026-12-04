import { useEffect, useRef, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { ArrowClockwiseIcon, WifiSlashIcon } from "@phosphor-icons/react"
import { probe, useOnline } from "../net/connectivity"
import { queryClient } from "../api/queryClient"
import { notifySuccess } from "../utils/notify"
import { LogoMark } from "./Logo"

/**
 * Full-screen notice while the device can't reach NonyFi. The app shell
 * is cached by the service worker, so this shows instead of the
 * browser's dinosaur. It re-checks on its own (net/connectivity) and
 * when "Try again" is tapped; coming back refreshes what was on screen.
 */
const OfflineScreen = () => {
    const online = useOnline()
    const [checking, setChecking] = useState(false)
    const wasOffline = useRef(false)

    useEffect(() => {
        if (!online) {
            wasOffline.current = true
            return
        }
        if (wasOffline.current) {
            wasOffline.current = false
            notifySuccess("You're back online")
            queryClient.invalidateQueries()
        }
    }, [online])

    const retry = async () => {
        setChecking(true)
        await probe()
        setTimeout(() => setChecking(false), 400)
    }

    return (
        <AnimatePresence>
            {!online && (
                <motion.div
                    role="alertdialog"
                    aria-live="assertive"
                    aria-label="You're offline"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 z-[100] bg-paper/95 backdrop-blur-sm flex items-center justify-center p-6"
                >
                    <div className="max-w-sm w-full flex flex-col items-center text-center gap-5">
                        <LogoMark size={40} />
                        <div className="relative h-24 w-24 rounded-full bg-text/[0.05] flex items-center justify-center">
                            <WifiSlashIcon size={44} className="text-text/60" />
                            <span className="absolute inset-0 rounded-full border-2 border-text/10 animate-ping" style={{ animationDuration: "2.4s" }} />
                        </div>
                        <div>
                            <h2 className="text-xl font-semibold">You're offline</h2>
                            <p className="text-sm text-text/55 mt-2">
                                NonyFi can't reach the internet right now. Your work is safe - we'll reconnect and refresh everything as soon as you're back.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={retry}
                            disabled={checking}
                            className="h-12 px-6 rounded-lg bg-primary text-paper font-medium flex items-center gap-2 disabled:opacity-70"
                        >
                            <ArrowClockwiseIcon size={18} className={checking ? "animate-spin" : ""} />
                            {checking ? "Checking…" : "Try again"}
                        </button>
                        <p className="text-xs text-text/40">Checking automatically in the background.</p>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    )
}

export default OfflineScreen
