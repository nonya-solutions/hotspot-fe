import { useEffect, useRef, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { ArrowClockwiseIcon, WifiSlashIcon } from "@phosphor-icons/react"
import { probe, useConnection } from "../net/connectivity"
import { queryClient } from "../api/queryClient"
import { notifySuccess } from "../utils/notify"
import { LogoMark } from "./Logo"
import UpdatingNote from "./UpdatingNote"

/**
 * Full-screen notice once the device really can't reach NonyFi (shorter
 * drops only show a small "Reconnecting" note, and nothing at all if they
 * last a few seconds - see net/connectivity). The app shell
 * is cached by the service worker, so this shows instead of the
 * browser's dinosaur. It re-checks on its own (net/connectivity) and
 * when "Try again" is tapped; coming back refreshes what was on screen.
 */
const OfflineScreen = () => {
    const connection = useConnection()
    const online = connection !== "offline"
    const [checking, setChecking] = useState(false)
    const wasOffline = useRef(false)
    const missed = useRef(false)

    useEffect(() => {
        if (connection !== "ok") {
            missed.current = true
            if (connection === "offline") wasOffline.current = true
            return
        }
        if (!missed.current) return
        missed.current = false
        // After a short drop, catch up without a word.
        if (wasOffline.current) notifySuccess("You're back online")
        wasOffline.current = false
        queryClient.invalidateQueries()
    }, [connection])

    const retry = async () => {
        setChecking(true)
        await probe()
        setTimeout(() => setChecking(false), 400)
    }

    return (
        <>
        {connection === "ok" && <UpdatingNote />}
        {connection === "retrying" && (
            <p role="status" className="pointer-events-none fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-[90] mx-auto flex w-max items-center gap-2 rounded-lg bg-overlay px-3.5 py-2 text-xs text-text/70 shadow-lg">
                <ArrowClockwiseIcon size={14} className="animate-spin" /> Reconnecting…
            </p>
        )}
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
        </>
    )
}

export default OfflineScreen
