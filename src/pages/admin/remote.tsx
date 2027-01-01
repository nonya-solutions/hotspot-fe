import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ArrowsClockwiseIcon, CopyIcon, DownloadSimpleIcon, ShieldCheckIcon, WarningIcon, XIcon } from "@phosphor-icons/react"
import { useState } from "react"
import { RemoteAccessState, routerApi, unwrap, useRouters } from "../../api/routers"
import { useRouterStore } from "../../store/router"
import { formatUptime } from "../../utils/format"
import RemoteManage from "../../components/RemoteManage"
import { notifyError, notifySuccess } from "../../utils/notify"
import { SkeletonFacts } from "../../components/PageSkeletons"

type Tab = "status" | "install" | "connect"

/** RFC1918 / CGNAT ranges: an address like this is not reachable from the internet. */
const isPrivateIPv4 = (ip: string) =>
    /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(ip)

const copy = async (text: string) => {
    try {
        await navigator.clipboard.writeText(text)
        notifySuccess("Copied to clipboard")
    } catch {
        notifyError("Couldn't copy automatically — please copy it manually")
    }
}

const Row = ({ label, value, mono, onCopy }: { label: string; value: string; mono?: boolean; onCopy?: boolean }) => (
    <div className="flex items-center justify-between gap-4 py-3 last:border-0">
        <span className="text-sm text-text/60">{label}</span>
        <span className={`flex items-center gap-2 text-sm text-right min-w-0 ${mono ? "font-mono" : ""}`}>
            <span className="truncate">{value || "—"}</span>
            {onCopy && value && (
                <button type="button" onClick={() => copy(value)} aria-label={`Copy ${label}`} className="text-text/40 hover:text-text">
                    <CopyIcon size={14} />
                </button>
            )}
        </span>
    </div>
)

const Step = ({ n, children }: { n: number; children: React.ReactNode }) => (
    <li className="flex gap-3">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-xs font-semibold text-primary">{n}</span>
        <div className="text-sm text-text/80 leading-relaxed min-w-0">{children}</div>
    </li>
)

export default function RemoteAccessPage() {
    const queryClient = useQueryClient()
    const routerId = useRouterStore(s => s.activeRouterId)
    const { data: list } = useRouters()
    const router = list?.routers.find(r => r.id === routerId)
    const [tab, setTab] = useState<Tab>("status")
    const [showReminder, setShowReminder] = useState(true)

    const key = ["router", "remote-access", routerId]
    const state = useQuery({
        queryKey: key,
        queryFn: () => unwrap(routerApi.remoteAccess(routerId!)),
        enabled: Boolean(routerId),
    })
    const s: RemoteAccessState | undefined = state.data

    const toggle = useMutation({
        mutationFn: (enabled: boolean) => unwrap(routerApi.setRemoteAccess(routerId!, enabled)),
        onSuccess: (next) => {
            queryClient.setQueryData(key, next)
            queryClient.invalidateQueries({ queryKey: ["routers", "list"] })
            notifySuccess(next.enabled ? "WinBox can now reach the router from the internet" : "Router closed to the internet again")
        },
        onError: (e: Error) => notifyError(e.message),
    })

    // Reachable right now (recent telemetry), not just "tunnel was set up".
    const connected = Boolean(router?.online)
    const open = Boolean(s?.enabled)
    const winboxTarget = s?.wanAddress ? `${s.wanAddress}:8291` : ""
    const behindNat = Boolean(s?.wanAddress && isPrivateIPv4(s.wanAddress))

    const tabs: { id: Tab; label: string }[] = [
        { id: "status", label: "Status" },
        { id: "install", label: "Install Winbox" },
        { id: "connect", label: "Connect" },
    ]

    return (
        <div className="flex flex-col gap-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0">
                    <h1 className="text-xl font-semibold">Remote management</h1>
                    <p className="text-sm text-text/50 truncate">{router?.name ?? "Select a router in the header"}</p>
                </div>
                <span className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium ${open
                    ? "bg-orange-300/10 text-orange-400"
                    : "bg-primary/10 text-primary"}`}>
                    {open ? "Open to internet" : "Closed (safe)"}
                </span>
            </div>

            {routerId && <RemoteManage routerId={routerId} online={connected} />}

            <div>
                <h2 className="font-semibold">Direct WinBox on the router's internet address</h2>
                <p className="text-sm text-text/50">Only if the options above don't work for you. This opens the router to the internet, so close it when you're done.</p>
            </div>

            {/* While ports are open this stays on every tab, with the way to close them. */}
            {open ? (
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-xl bg-orange-300/10 px-4 py-3">
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                        <WarningIcon size={20} className="mt-0.5 shrink-0 text-orange-400" />
                        <p className="text-sm leading-relaxed text-orange-400">
                            <span className="font-semibold">Your router is open to the internet. </span>
                            Strangers can try to log in to it. Close it as soon as you're done.
                            {!connected && " The router is offline now; close it when it comes back."}
                        </p>
                    </div>
                    <button
                        type="button"
                        disabled={!connected || toggle.isPending}
                        onClick={() => toggle.mutate(false)}
                        className="h-10 px-4 rounded-lg bg-danger text-paper text-sm font-semibold whitespace-nowrap disabled:opacity-50 shrink-0"
                    >
                        {toggle.isPending ? "Closing…" : "Close now"}
                    </button>
                </div>
            ) : showReminder && (
                <div className="flex items-start gap-3 rounded-xl bg-orange-300/10 px-4 py-3">
                    <WarningIcon size={20} className="mt-0.5 shrink-0 text-orange-400" />
                    <p className="text-sm leading-relaxed text-orange-400">
                        <span className="font-semibold">Tip: </span>
                        Only open this while you're using WinBox, and close it when you finish.
                    </p>
                    <button type="button" onClick={() => setShowReminder(false)} aria-label="Dismiss" className="ml-auto shrink-0 text-orange-400/70 hover:text-orange-400">
                        <XIcon size={16} />
                    </button>
                </div>
            )}

            <div role="tablist" className="grid grid-cols-3 gap-1 rounded-xl bg-pale p-1">
                {tabs.map(t => (
                    <button
                        key={t.id}
                        type="button"
                        role="tab"
                        aria-selected={t.id === tab}
                        onClick={() => setTab(t.id)}
                        className={`rounded-lg min-h-11 px-2 text-sm font-medium transition-colors ${t.id === tab ? "bg-paper text-text shadow-sm" : "text-text/60 hover:text-text"}`}
                    >
                        {t.label}
                    </button>
                ))}
            </div>


            {tab === "status" && (
                <div className="rounded-xl bg-pale">
                    <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                        <div className="flex items-center gap-3">
                            <span className={`flex h-10 w-10 items-center justify-center rounded-lg ${open ? "bg-orange-300/10 text-orange-400" : "bg-primary/10 text-primary"}`}>
                                <ShieldCheckIcon size={20} weight="fill" />
                            </span>
                            <div>
                                <p className="font-semibold">{open ? "Open to the internet" : "Closed to the internet"}</p>
                                <p className="text-sm text-text/60">
                                    {!connected ? "The router is offline, so this can't be changed now" : open ? "WinBox can connect from anywhere using the internet address below" : "Only NonyFi can reach the router. This is the safe setting."}
                                </p>
                            </div>
                        </div>
                        <div className="flex gap-2">
                            <button
                                type="button"
                                onClick={() => state.refetch()}
                                className="h-10 px-3 rounded-lg flex items-center gap-2 text-sm bg-text/[0.04]"
                            >
                                <ArrowsClockwiseIcon size={16} className={state.isFetching ? "animate-spin" : ""} /> Refresh
                            </button>
                            <button
                                type="button"
                                disabled={!connected || toggle.isPending || !s}
                                onClick={() => toggle.mutate(!open)}
                                className={`h-10 px-4 rounded-lg text-sm font-semibold disabled:opacity-50 ${open ? "bg-danger/10 text-danger" : "bg-primary text-paper"}`}
                            >
                                {toggle.isPending ? "Please wait…" : open ? "Close" : "Open"}
                            </button>
                        </div>
                    </div>
                    <div className="px-5 py-2">
                        {state.isLoading ? (
                            <SkeletonFacts rows={5} className="py-3" />
                        ) : (
                            <>
                                <Row label="Router" value={connected ? "Online" : s?.connected ? "Offline" : "Not connected"} />
                                <Row label="Internet address" value={s?.wanAddress ?? ""} mono onCopy />
                                {/* Not copyable: only the NonyFi server can reach this address.
                                    Typing it into WinBox just hangs on "Connecting". */}
                                <Row label="NonyFi tunnel address" value={s?.vpnAddress ? `${s.vpnAddress} (server only)` : ""} mono />
                                <Row label="Router uptime" value={s?.uptimeSeconds ? formatUptime(s.uptimeSeconds) : ""} />
                                <Row label="Last heard from" value={s?.lastSeen ?? "Never"} />
                                <Row label="Checked at" value={s?.checkedAt ?? ""} />
                            </>
                        )}
                    </div>
                </div>
            )}

            {tab === "install" && (
                <div className="rounded-xl p-5 flex flex-col gap-5 bg-pale">
                    <p className="text-sm text-text/70">
                        Winbox is MikroTik's free desktop tool for managing RouterOS. You only need it when you
                        want to change the router by hand; the dashboard doesn't need it.
                    </p>
                    <ol className="flex flex-col gap-4">
                        <Step n={1}>
                            Download Winbox 4 for your computer from MikroTik's official download page (Windows,
                            macOS and Linux builds are listed under <em>Winbox</em>).
                            <div className="mt-2">
                                <a
                                    href="https://mikrotik.com/download/winbox"
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-primary text-paper text-sm"
                                >
                                    <DownloadSimpleIcon size={16} /> mikrotik.com/download/winbox
                                </a>
                            </div>
                        </Step>
                        <Step n={2}>
                            <strong>Windows:</strong> unzip and run <code>WinBox.exe</code>. <strong>macOS:</strong> open the
                            <code> .dmg</code> and drag WinBox to Applications. <strong>Linux:</strong> unzip and run <code>./WinBox</code>.
                        </Step>
                        <Step n={3}>
                            Only download Winbox from mikrotik.com. Copies from other sites have been used to spread malware.
                        </Step>
                    </ol>
                </div>
            )}

            {tab === "connect" && (
                <div className="rounded-xl p-5 flex flex-col gap-5 bg-pale">
                    {!open && (
                        <div className="rounded-lg bg-text/[0.05] p-4 text-sm text-text/70 flex flex-wrap items-center justify-between gap-3">
                            <span>Ports are closed. Open them first, then connect.</span>
                            <button
                                type="button"
                                disabled={!connected || toggle.isPending}
                                onClick={() => toggle.mutate(true)}
                                className="h-9 px-4 rounded-lg bg-primary text-paper disabled:opacity-50"
                            >
                                Open ports
                            </button>
                        </div>
                    )}
                    <ol className="flex flex-col gap-4">
                        <Step n={1}>
                            In Winbox, enter this in <strong>Connect To</strong>:
                            <div className="mt-2 flex gap-2">
                                <input readOnly value={winboxTarget || "Router address unavailable (router offline)"} className="h-10 px-3 rounded-lg bg-field outline-none font-mono text-sm w-full max-w-xs" />
                                <button type="button" disabled={!winboxTarget} onClick={() => copy(winboxTarget)} className="h-10 px-3 rounded-lg bg-text/[0.06] text-sm disabled:opacity-50">Copy</button>
                            </div>
                        </Step>
                        <Step n={2}>
                            Log in with the router's own <strong>admin</strong> account (the one you used to set it up).
                            The dashboard's <code>hsmgr_api</code> user is API-only and can't log into Winbox.
                        </Step>
                        <Step n={3}>
                            When you're finished, <strong>close the ports</strong>.
                            {open && (
                                <div className="mt-2">
                                    <button
                                        type="button"
                                        disabled={!connected || toggle.isPending}
                                        onClick={() => toggle.mutate(false)}
                                        className="h-10 px-4 rounded-lg bg-danger text-paper text-sm font-semibold disabled:opacity-50"
                                    >
                                        {toggle.isPending ? "Closing…" : "Close ports now"}
                                    </button>
                                </div>
                            )}
                        </Step>
                    </ol>
                    {behindNat && (
                        <div className="rounded-lg bg-orange-300/10 p-4 text-sm text-orange-400">
                            The router's WAN address <span className="font-mono">{s?.wanAddress}</span> is a private address, so the
                            router sits behind another router or the ISP's NAT. Winbox can reach it only from that same
                            network, or once port 8291 is forwarded to it on the upstream router.
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}
