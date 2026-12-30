import { useState } from "react"
import { BrowserIcon, CheckIcon, CopyIcon, DesktopIcon, LockKeyIcon, XIcon } from "@phosphor-icons/react"
import { WinBoxRelay, routerApi, unwrap } from "../api/routers"
import { notifyError, notifySuccess } from "../utils/notify"

/**
 * Full management of the router through NonyFi - no public IP, no open
 * ports on the router:
 *   - WebFig: the router's own web UI, opened in a new tab via the server.
 *   - WinBox: a short-lived relay on the server for the real WinBox app.
 * Both still ask for the router's own admin login.
 */
const RemoteManage = ({ routerId, online }: { routerId: number; online: boolean }) => {
    const [opening, setOpening] = useState(false)
    const [relay, setRelay] = useState<WinBoxRelay | null>(null)
    const [relayBusy, setRelayBusy] = useState(false)
    const [copied, setCopied] = useState(false)

    const openWebFig = async () => {
        // Open the tab now (inside the click) so popup blockers allow it,
        // then point it at the one-time link.
        const tab = window.open("about:blank", "_blank")
        setOpening(true)
        try {
            const { url } = await unwrap(routerApi.openWebFig(routerId))
            if (tab) {
                tab.opener = null
                tab.location.href = url
            } else {
                window.location.assign(url)
            }
        } catch (e) {
            tab?.close()
            notifyError(e instanceof Error ? e.message : "Couldn't open the router. Try again.")
        } finally {
            setOpening(false)
        }
    }

    const openRelay = async () => {
        setRelayBusy(true)
        try {
            setRelay(await unwrap(routerApi.openWinBox(routerId)))
        } catch (e) {
            notifyError(e instanceof Error ? e.message : "Couldn't open WinBox")
        } finally {
            setRelayBusy(false)
        }
    }

    const closeRelay = async () => {
        setRelayBusy(true)
        try {
            await unwrap(routerApi.closeWinBox(routerId))
            setRelay(null)
            notifySuccess("WinBox address closed")
        } catch {
            /* toast shown by the client */
        } finally {
            setRelayBusy(false)
        }
    }

    const copy = async (v: string) => {
        try {
            await navigator.clipboard.writeText(v)
            setCopied(true)
            setTimeout(() => setCopied(false), 1500)
        } catch { /* selectable */ }
    }

    return (
        <section className="rounded-xl bg-pale p-5 flex flex-col gap-5">
            <div>
                <h2 className="font-semibold">Manage this router</h2>
                <p className="text-sm text-text/55">
                    Open your router's settings safely through NonyFi. Your router stays closed to the internet.
                </p>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-lg bg-paper p-4 flex flex-col gap-3">
                    <div className="flex items-center gap-3">
                        <span className="h-10 w-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center"><BrowserIcon size={20} /></span>
                        <div>
                            <p className="font-medium">WebFig in your browser</p>
                            <p className="text-xs text-text/50">All router settings in a new tab. Works on phones too.</p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={openWebFig}
                        disabled={!online || opening}
                        className="h-11 rounded-lg bg-primary text-paper font-medium disabled:opacity-50"
                    >
                        {opening ? "Opening…" : "Open WebFig"}
                    </button>
                </div>

                <div className="rounded-lg bg-paper p-4 flex flex-col gap-3">
                    <div className="flex items-center gap-3">
                        <span className="h-10 w-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center"><DesktopIcon size={20} /></span>
                        <div>
                            <p className="font-medium">WinBox app</p>
                            <p className="text-xs text-text/50">Get an address to type into WinBox's <strong>Connect To</strong> box (not the 10.10.x.x tunnel address). It only works from your current internet connection.</p>
                        </div>
                    </div>
                    {relay ? (
                        <div className="flex flex-col gap-2">
                            <div className="flex gap-2">
                                <input readOnly value={relay.address} className="h-11 px-3 rounded-lg bg-field outline-none font-mono text-sm flex-1 min-w-0" />
                                <button type="button" onClick={() => copy(relay.address)} className="h-11 w-11 rounded-lg bg-text/[0.06] flex items-center justify-center" aria-label="Copy address">
                                    {copied ? <CheckIcon size={16} className="text-primary" /> : <CopyIcon size={16} />}
                                </button>
                                <button type="button" onClick={closeRelay} disabled={relayBusy} className="disabled:opacity-50 h-11 w-11 rounded-lg bg-danger/10 text-danger flex items-center justify-center" aria-label="Close WinBox address">
                                    <XIcon size={16} />
                                </button>
                            </div>
                            <p className="text-xs text-text/50">
                                Copy this into WinBox where it says <strong>Connect To</strong>. It works only from your current internet connection and closes after 24 hours{relay.expiresAt ? ` (until ${new Date(relay.expiresAt).toLocaleString()})` : ""}.
                            </p>
                        </div>
                    ) : (
                        <button
                            type="button"
                            onClick={openRelay}
                            disabled={!online || relayBusy}
                            className="h-11 rounded-lg bg-text/[0.06] font-medium disabled:opacity-50"
                        >
                            {relayBusy ? "Opening…" : "Get WinBox address"}
                        </button>
                    )}
                </div>
            </div>

            <p className="flex items-start gap-2 text-xs text-text/50">
                <LockKeyIcon size={14} className="mt-0.5 shrink-0" />
                Log in with your router's username and password. Access closes on its own after a while.
                {!online && " The router is offline now, so these won't work until it's back."}
            </p>
        </section>
    )
}

export default RemoteManage
