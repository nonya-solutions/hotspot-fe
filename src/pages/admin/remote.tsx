import { useEffect, useState } from "react"
import Dropdown from "../../components/Dropdown"
import { Get, Post } from "../../api/index"

type ConnectionState = "connected" | "disconnected" | "connecting"
type RemoteAccessTab = "status" | "install" | "connect"

interface RouterListItem {
    id: number
    name: string
    connected: boolean
    remoteAccess: boolean
}

interface RouterListResponse {
    routers: RouterListItem[]
}

interface RemoteAccessStatus {
    enabled: boolean
    port: number
    isPortOpen: boolean
    uptimeSeconds: number
    lastConnectedLabel: string
    lastUpdatedLabel: string
}

interface RemoteAccessResponse {
    status: RemoteAccessStatus
}

const STATE_LABEL: Record<ConnectionState, string> = {
    connected: "Connected",
    disconnected: "Disconnected",
    connecting: "Connecting",
}

const STATE_PILL_CLASSES: Record<ConnectionState, string> = {
    connected: "border-primary/20 bg-primary/10 text-primary",
    disconnected: "border-danger/20 bg-danger/10 text-danger",
    connecting: "border-warning/20 bg-warning/10 text-warning",
}

function StatusPill({ state }: { state: ConnectionState }) {
    return (
        <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-base font-medium ${STATE_PILL_CLASSES[state]}`}>
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M8.111 16.404a5.5 5.5 0 0 1 7.778 0M12 20h.01M4.929 12.929a10 10 0 0 1 14.142 0" />
            </svg>
            {STATE_LABEL[state]}
        </span>
    )
}

const formatUptime = (totalSeconds: number): string => {
    if (!totalSeconds) return "0s"
    const minutes = Math.floor(totalSeconds / 60)
    if (minutes < 60) return `${minutes}m ${totalSeconds % 60}s`
    const hours = Math.floor(minutes / 60)
    return `${hours}h ${minutes % 60}m`
}

export default function RemoteAccessPage() {
    const [routers, setRouters] = useState<RouterListItem[]>([])
    const [selectedId, setSelectedId] = useState<number | null>(null)
    const [activeTab, setActiveTab] = useState<RemoteAccessTab>("status")
    const [showReminder, setShowReminder] = useState(true)
    const [status, setStatus] = useState<RemoteAccessStatus | null>(null)
    const [isRefreshing, setIsRefreshing] = useState(false)
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        Get<RouterListResponse>("router/list")
            .then(res => {
                if (res.status < 400 && res.data.routers?.length) {
                    setRouters(res.data.routers)
                    setSelectedId(res.data.routers[0].id)
                }
            })
            .catch(() => {})
            .finally(() => setLoading(false))
    }, [])

    useEffect(() => {
        if (!selectedId) return
        setStatus(null)
        Get<RemoteAccessResponse>(`router/${selectedId}/remote-access`)
            .then(res => { if (res.status < 400) setStatus(res.data.status) })
            .catch(() => {})
    }, [selectedId])

    const selectedRouter = routers.find(r => r.id === selectedId)

    const connectionState: ConnectionState = selectedRouter?.connected && status?.isPortOpen
        ? "connected"
        : "disconnected"

    const handleTogglePort = async () => {
        if (!selectedId || !status) return
        const next = !status.isPortOpen
        try {
            const res = await Post<RemoteAccessStatus, { enabled: boolean }>(
                `router/${selectedId}/remote-access`,
                { enabled: next }
            )
            if (res.status < 400) setStatus(res.data)
        } catch { /* ignore */ }
    }

    const handleRefreshStatus = () => {
        if (!selectedId) return
        setIsRefreshing(true)
        Get<RemoteAccessResponse>(`router/${selectedId}/remote-access`)
            .then(res => { if (res.status < 400) setStatus(res.data.status) })
            .catch(() => {})
            .finally(() => setIsRefreshing(false))
    }

    const tabs: { id: RemoteAccessTab; label: string }[] = [
        { id: "status", label: "Status" },
        { id: "install", label: "Install" },
        { id: "connect", label: "Connect" },
    ]

    const routerNames = routers.map(r => r.name)
    const selectedName = selectedRouter?.name ?? ""

    return (
        <div className="bg-paper/60">
            <div className="mx-auto flex flex-col gap-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                            <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M8.5 16.5a5 5 0 0 1 7 0M5 13a9.5 9.5 0 0 1 14 0M12 20h.01" />
                            </svg>
                        </span>
                        <div>
                            <h1 className="text-lg font-semibold text-text">Remote Winbox Access</h1>
                            <p className="text-base text-text/60">{selectedName || (loading ? "Loading..." : "No router")}</p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        {routerNames.length > 0 && (
                            <Dropdown<string>
                                value={selectedName}
                                onChange={name => {
                                    const r = routers.find(x => x.name === name)
                                    if (r) setSelectedId(r.id)
                                }}
                                options={routerNames}
                                placeholder="Select router"
                            />
                        )}
                        <StatusPill state={connectionState} />
                    </div>
                </div>

                {showReminder && (
                    <div className="flex items-start gap-3 rounded-xl bg-orange-300/5 px-5 py-4">
                        <svg className="mt-0.5 h-5 w-5 shrink-0 text-orange-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
                        </svg>
                        <p className="text-base leading-relaxed text-orange-300">
                            <span className="font-semibold">Security reminder — </span>
                            Close your ports when you're not using them to avoid malicious attacks. You can open them again any time you need to reach your devices.
                        </p>
                        <button
                            type="button"
                            onClick={() => setShowReminder(false)}
                            aria-label="Dismiss security reminder"
                            className="ml-auto shrink-0 rounded-md p-1 text-warning/70 hover:bg-warning/10 hover:text-warning"
                        >
                            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                            </svg>
                        </button>
                    </div>
                )}

                <div role="tablist" className="grid grid-cols-3 gap-1 rounded-xl bg-pale p-1">
                    {tabs.map(tab => {
                        const isActive = tab.id === activeTab
                        return (
                            <button
                                key={tab.id}
                                type="button"
                                role="tab"
                                aria-selected={isActive}
                                onClick={() => setActiveTab(tab.id)}
                                className={`rounded-lg px-4 py-2.5 text-base font-medium transition-colors ${isActive ? "bg-paper text-text shadow-sm" : "text-text/60 hover:text-text"}`}
                            >
                                {tab.label}
                            </button>
                        )
                    })}
                </div>

                {activeTab === "status" && (
                    <div className="rounded-2xl border border-text/10 bg-paper">
                        <div className="flex items-center justify-between border-b border-text/10 px-6 py-5">
                            <h2 className="text-text">Connection Status</h2>
                            <StatusPill state={connectionState} />
                        </div>

                        <div className="px-6 py-5">
                            {!status ? (
                                <p className="text-sm text-text/40">{loading ? "Loading..." : "No status available"}</p>
                            ) : (
                                <>
                                    <div className="flex items-center justify-between gap-4 rounded-xl bg-pale px-5 py-4">
                                        <div className="flex items-center gap-3">
                                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                                                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 2 4 5v6c0 5 3.5 9 8 11 4.5-2 8-6 8-11V5l-8-3Z" />
                                                </svg>
                                            </span>
                                            <div>
                                                <p className="font-semibold text-text">
                                                    Port {status.port} {status.isPortOpen ? "Open" : "Closed"}
                                                </p>
                                                <p className="text-base text-text/60">
                                                    {status.isPortOpen ? "Remote access enabled" : "Remote access disabled"}
                                                </p>
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={handleTogglePort}
                                            className={`shrink-0 rounded-lg px-4 py-2.5 text-base font-semibold transition-colors ${status.isPortOpen
                                                ? "bg-danger/10 text-danger hover:bg-danger/20"
                                                : "bg-primary text-paper hover:bg-primary/90"
                                                }`}
                                        >
                                            {status.isPortOpen ? "Close Port" : "Open Port"}
                                        </button>
                                    </div>

                                    <div className="mt-5 grid grid-cols-1 gap-5 border-t border-text/10 pt-5 sm:grid-cols-2">
                                        <div className="flex items-center gap-3">
                                            <svg className="h-5 w-5 shrink-0 text-text/60" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                                                <circle cx="12" cy="12" r="9" />
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 7v5l3 3" />
                                            </svg>
                                            <div>
                                                <p className="text-base font-medium text-text">Uptime</p>
                                                <p className="text-base text-text/60">{formatUptime(status.uptimeSeconds)}</p>
                                            </div>
                                        </div>
                                        <div>
                                            <p className="text-base font-medium text-text">Last Connected</p>
                                            <p className="text-base text-text/60">{status.lastConnectedLabel}</p>
                                        </div>
                                    </div>

                                    <div className="mt-5 flex flex-wrap items-center gap-3">
                                        <button
                                            type="button"
                                            onClick={handleRefreshStatus}
                                            disabled={isRefreshing}
                                            className="inline-flex items-center gap-2 rounded-lg border border-text/10 bg-paper px-4 py-2.5 text-base text-text hover:bg-text/5 disabled:opacity-60"
                                        >
                                            <svg className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582M20 20v-5h-.581M5.635 8.5A8 8 0 0 1 19.418 8.5M18.365 15.5A8 8 0 0 1 4.582 15.5" />
                                            </svg>
                                            Refresh Status
                                        </button>
                                    </div>

                                    <p className="mt-4 text-xs text-text/60">Last updated: {status.lastUpdatedLabel}</p>
                                </>
                            )}
                        </div>
                    </div>
                )}

                {activeTab === "install" && (
                    <div className="rounded-2xl border border-text/10 bg-paper px-6 py-10 text-center text-text/60">
                        Install instructions go here.
                    </div>
                )}

                {activeTab === "connect" && (
                    <div className="rounded-2xl border border-text/10 bg-paper px-6 py-10 text-center text-text/60">
                        Connect instructions go here.
                    </div>
                )}
            </div>
        </div>
    )
}
