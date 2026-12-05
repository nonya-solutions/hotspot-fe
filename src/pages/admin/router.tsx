import { isLive } from "../../live/stream"
import {
    ArrowsClockwiseIcon,
    ClockCounterClockwiseIcon,
    HardDrivesIcon,
    PencilSimpleIcon,
    PulseIcon,
    TicketIcon,
    TrashIcon,
    BrowserIcon,
    UsersIcon,
} from "@phosphor-icons/react"
import { useEffect, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Area, AreaChart, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import RouterFormModal from "../../forms/routers"
import StatCard from "../../components/StatCard"
import Modal from "../../components/Modal"
import Skeleton, { SkeletonChart } from "../../components/Skeleton"
import AddRouterFlow from "../../components/AddRouterFlow"
import { DashboardStatPoint, routerApi, routerKeys, unwrap, useRouters, useSwitchRouter } from "../../api/routers"
import { useRouterStore } from "../../store/router"
import { formatBytes, formatUptime } from "../../utils/format"
import { notifyError, notifySuccess } from "../../utils/notify"

const chartTooltipStyle = {
    contentStyle: { background: "transparent", border: "none", padding: 0 },
    wrapperClassName: "!bg-overlay !border-0 !ring-1 !ring-text/10 !text-text !rounded-lg !text-xs !px-3 !py-2 !shadow-md",
}

const StatusPill = ({ connected, online }: { connected: boolean; online: boolean }) => {
    const [label, cls, dot] = online
        ? ["Online", "bg-primary/10 text-primary", "bg-primary"]
        : connected
            ? ["Offline", "bg-orange-400/10 text-orange-400", "bg-orange-400"]
            : ["Not connected", "bg-danger/10 text-danger", "bg-danger"]
    return (
        <span className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium whitespace-nowrap bg-text/[0.04] ${cls}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
            {label}
        </span>
    )
}

/* ---------- Page ---------- */

const Routers = () => {
    const queryClient = useQueryClient()
    const activeRouterId = useRouterStore(s => s.activeRouterId)
    const switchRouter = useSwitchRouter()
    const routersQuery = useRouters()
    const routers = routersQuery.data?.routers ?? []
    const activeItem = routers.find(r => r.id === activeRouterId) ?? null

    const [editing, setEditing] = useState(false)
    const [confirmDelete, setConfirmDelete] = useState(false)

    // Telemetry is sampled by the backend every 30s. Each sample arrives
    // on the live stream and refreshes this query; the timer is only the
    // fallback while the stream is down.
    const dashboardQuery = useQuery({
        queryKey: ["router", "dashboard", activeRouterId],
        queryFn: () => unwrap(routerApi.dashboard()),
        refetchInterval: q => (q.state.data?.connected && !isLive() ? 30_000 : false),
    })
    const dashboard = dashboardQuery.data
    const connected = Boolean(dashboard?.connected)

    // Uptime ticks locally between refreshes, seeded from the router.
    const [uptime, setUptime] = useState(0)
    useEffect(() => {
        setUptime(dashboard?.uptimeSeconds ?? 0)
        if (!dashboard?.uptimeSeconds) return
        const t = setInterval(() => setUptime(u => u + 1), 1000)
        return () => clearInterval(t)
    }, [dashboard?.uptimeSeconds])

    const series: DashboardStatPoint[] = dashboard?.stats?.length
        ? dashboard.stats
        : [{ time: "now", cpu: 0, memory: 0, download: 0, upload: 0, activeUsers: 0 }]
    const latest = series[series.length - 1]

    const invalidate = () => queryClient.invalidateQueries({ queryKey: ["routers"] })

    const update = useMutation({
        mutationFn: (body: Parameters<typeof routerApi.update>[1]) => unwrap(routerApi.update(activeRouterId!, body)),
        onSuccess: () => {
            notifySuccess("Router updated")
            setEditing(false)
            invalidate()
            queryClient.invalidateQueries({ queryKey: ["router", "dashboard"] })
        },
        onError: (e: Error) => notifyError(e.message),
    })

    const remove = useMutation({
        mutationFn: () => unwrap(routerApi.remove(activeRouterId!)),
        onSuccess: async () => {
            notifySuccess("Router removed")
            setConfirmDelete(false)
            await queryClient.invalidateQueries({ queryKey: routerKeys.list })
            const next = (queryClient.getQueryData(routerKeys.list) as { routers: { id: number }[] } | undefined)?.routers?.[0]
            if (next) switchRouter(next.id)
            queryClient.invalidateQueries({ queryKey: ["routers", "gate"] })
        },
        onError: (e: Error) => notifyError(e.message),
    })

    const sync = useMutation({
        mutationFn: () => unwrap(routerApi.syncVouchers(activeRouterId!)),
        onSuccess: (d) => {
            notifySuccess(d.pending > 0
                ? `${d.provisioned} voucher(s) pushed, ${d.pending} still pending`
                : `${d.provisioned} voucher(s) pushed — all vouchers are on the router`)
            invalidate()
        },
        onError: (e: Error) => notifyError(e.message),
    })

    const pushPortal = useMutation({
        mutationFn: () => unwrap(routerApi.pushPortal(activeRouterId!)),
        onSuccess: () => notifySuccess("Login page updated on the router. Reload it on your phone to see it."),
        onError: (e: Error) => notifyError(e.message),
    })

    const maxUsers = Math.max(4, ...series.map(p => p.activeUsers))

    return (
        <div className="flex flex-col gap-6">
            {/* Title + actions */}
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-3">
                        <h3 className="text-xl font-semibold truncate">
                            {dashboard?.router?.name ?? activeItem?.name ?? "Router"}
                        </h3>
                        {dashboard && <StatusPill connected={connected} online={Boolean(dashboard.online)} />}
                    </div>
                    <p className="text-sm text-text/40 mt-1">
                        {[activeItem?.brand, activeItem?.model, activeItem?.location].filter(Boolean).join(" · ") || "Live health and traffic for the selected router"}
                        {dashboard?.lastSeen && ` · last sample ${dashboard.lastSeen}`}
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <button
                        onClick={() => { dashboardQuery.refetch(); routersQuery.refetch() }}
                        className="h-10 px-3 rounded-lg flex items-center gap-2 text-sm bg-text/[0.04]"
                    >
                        <ArrowsClockwiseIcon size={16} className={dashboardQuery.isFetching ? "animate-spin" : ""} /> Refresh
                    </button>
                    <button
                        onClick={() => sync.mutate()}
                        disabled={!connected || sync.isPending}
                        title={connected ? "Push vouchers generated for this router onto it now" : "Router must be connected"}
                        className="h-10 px-3 rounded-lg flex items-center gap-2 text-sm disabled:opacity-50 bg-text/[0.04]"
                    >
                        <TicketIcon size={16} /> {sync.isPending ? "Syncing…" : "Sync vouchers"}
                    </button>
                    <button
                        onClick={() => pushPortal.mutate()}
                        disabled={!connected || pushPortal.isPending}
                        title={connected ? "Install the latest login page, walled garden and free-trial setting on this router now" : "Router must be connected"}
                        className="h-10 px-3 rounded-lg flex items-center gap-2 text-sm disabled:opacity-50 bg-text/[0.04]"
                    >
                        <BrowserIcon size={16} /> {pushPortal.isPending ? "Updating…" : "Update portal"}
                    </button>
                    <button
                        onClick={() => setEditing(true)}
                        disabled={!activeItem}
                        className="h-10 px-3 rounded-lg flex items-center gap-2 text-sm disabled:opacity-50 bg-text/[0.04]"
                    >
                        <PencilSimpleIcon size={16} /> Edit
                    </button>
                    <button
                        onClick={() => setConfirmDelete(true)}
                        disabled={!activeItem}
                        className="h-10 px-3 rounded-lg bg-danger/10 text-danger flex items-center gap-2 text-sm disabled:opacity-50"
                    >
                        <TrashIcon size={16} /> Remove
                    </button>
                </div>
            </div>


            {/* Set up, but the backend can't reach it right now */}
            {dashboard && connected && !dashboard.online && (
                <div className="rounded-lg bg-orange-400/10 p-4 text-sm text-orange-400">
                    The backend hasn't reached this router since {dashboard.lastSeen ?? "it was set up"}. Check that it is
                    powered on and has internet, and that its WireGuard peer has a recent handshake
                    (<code>/interface wireguard peers print</code>). If the API restarted on macOS, make sure it runs as root
                    so the <code>utun9</code> tunnel is back up. Figures below are from the last sample.
                </div>
            )}

            {/* Not connected: show how to connect this router */}
            {dashboard && !connected && (
                <div className="rounded-lg p-4 sm:p-5 bg-text/[0.04]">
                    <AddRouterFlow key={activeRouterId ?? 0} start="connect" poll={false} onConnected={() => dashboardQuery.refetch()} />
                </div>
            )}

            {/* Stat cards */}
            {dashboardQuery.isLoading ? (
                <div className="flex flex-wrap gap-3">{[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-28 flex-1 min-w-[180px]" />)}</div>
            ) : (
                <div className="flex flex-wrap gap-3">
                    <StatCard icon={<ClockCounterClockwiseIcon size={18} weight="fill" />} label="Uptime" title={formatUptime(uptime)} caption={dashboard?.online ? "Since the router last booted" : "Router offline"} />
                    <StatCard icon={<UsersIcon size={18} weight="fill" />} to="/admin/analytics" label="Active users" title={String(latest.activeUsers)} caption="Logged into the hotspot now" />
                    <StatCard icon={<PulseIcon size={18} weight="fill" />} to="/admin/analytics" label="CPU load" title={`${Math.round(latest.cpu)}%`} caption="Latest sample" />
                    <StatCard icon={<HardDrivesIcon size={18} weight="fill" />} to="/admin/analytics" label="Memory" title={`${latest.memory.toFixed(1)}%`} caption="RAM in use" />
                </div>
            )}

            {/* Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-xl p-4 text-text bg-pale">
                    <p className="text-sm font-medium mb-3">CPU & memory (last 30 min)</p>
                    {dashboardQuery.isLoading ? <SkeletonChart height={224} /> : (
                        <ResponsiveContainer width="100%" height={224}>
                            <AreaChart data={series}>
                                <defs>
                                    <linearGradient id="cpuGradient" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="var(--chart-6)" stopOpacity={0.25} />
                                        <stop offset="95%" stopColor="var(--chart-6)" stopOpacity={0} />
                                    </linearGradient>
                                    <linearGradient id="memoryGradient" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="var(--chart-2)" stopOpacity={0.25} />
                                        <stop offset="95%" stopColor="var(--chart-2)" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <XAxis dataKey="time" tick={{ fontSize: 11, fill: "currentColor" }} axisLine={{ stroke: "currentColor", strokeOpacity: 0.2 }} tickLine={false} minTickGap={24} />
                                <YAxis tick={{ fontSize: 11, fill: "currentColor" }} axisLine={{ stroke: "currentColor", strokeOpacity: 0.2 }} tickLine={false} domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} unit="%" width={44} />
                                <Tooltip cursor={false} {...chartTooltipStyle} formatter={(v, name) => [`${Number(v).toFixed(1)}%`, name === "cpu" ? "CPU" : "Memory"]} />
                                <Area type="monotone" dataKey="cpu" stroke="var(--chart-6)" strokeWidth={2} fill="url(#cpuGradient)" name="cpu" />
                                <Area type="monotone" dataKey="memory" stroke="var(--chart-2)" strokeWidth={2} fill="url(#memoryGradient)" name="memory" />
                            </AreaChart>
                        </ResponsiveContainer>
                    )}
                    <div className="flex justify-center gap-6 pt-2 text-xs text-text/70">
                        <span className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-sm bg-[var(--chart-6)]" />CPU</span>
                        <span className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-sm bg-[var(--chart-2)]" />Memory</span>
                    </div>
                </div>

                <div className="rounded-xl p-4 text-text bg-pale">
                    <p className="text-sm font-medium mb-3">Hotspot traffic rate</p>
                    {dashboardQuery.isLoading ? <SkeletonChart height={224} /> : (
                        <ResponsiveContainer width="100%" height={224}>
                            <LineChart data={series}>
                                <XAxis dataKey="time" tick={{ fontSize: 11, fill: "currentColor" }} axisLine={{ stroke: "currentColor", strokeOpacity: 0.2 }} tickLine={false} minTickGap={24} />
                                <YAxis tick={{ fontSize: 11, fill: "currentColor" }} axisLine={{ stroke: "currentColor", strokeOpacity: 0.2 }} tickLine={false} tickFormatter={v => `${formatBytes(v)}/s`} width={72} />
                                <Tooltip cursor={false} {...chartTooltipStyle} formatter={(v, name) => [`${formatBytes(Number(v))}/s`, String(name)]} />
                                <Line type="monotone" dataKey="download" stroke="var(--chart-4)" strokeWidth={2} dot={false} name="Download" />
                                <Line type="monotone" dataKey="upload" stroke="var(--chart-3)" strokeWidth={2} strokeDasharray="4 4" dot={false} name="Upload" />
                            </LineChart>
                        </ResponsiveContainer>
                    )}
                    <div className="flex justify-center gap-6 pt-2 text-xs text-text/70">
                        <span className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-sm bg-[var(--chart-4)]" />Download</span>
                        <span className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-sm bg-[var(--chart-3)]" />Upload</span>
                    </div>
                </div>
            </div>

            <div className="rounded-xl p-4 text-text bg-pale">
                <p className="text-sm font-medium mb-3">Active users over time</p>
                {dashboardQuery.isLoading ? <SkeletonChart height={220} /> : (
                    <ResponsiveContainer width="100%" height={220}>
                        <AreaChart data={series}>
                            <defs>
                                <linearGradient id="usersGradient" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="var(--chart-5)" stopOpacity={0.3} />
                                    <stop offset="95%" stopColor="var(--chart-5)" stopOpacity={0.02} />
                                </linearGradient>
                            </defs>
                            <XAxis dataKey="time" tick={{ fontSize: 11, fill: "currentColor" }} axisLine={{ stroke: "currentColor", strokeOpacity: 0.2 }} tickLine={false} minTickGap={24} />
                            <YAxis tick={{ fontSize: 11, fill: "currentColor" }} axisLine={{ stroke: "currentColor", strokeOpacity: 0.2 }} tickLine={false} allowDecimals={false} domain={[0, maxUsers]} width={32} />
                            <Tooltip cursor={false} {...chartTooltipStyle} formatter={(v) => [Number(v), "Active users"]} />
                            <Area type="monotone" dataKey="activeUsers" stroke="var(--chart-5)" strokeWidth={2} fill="url(#usersGradient)" />
                        </AreaChart>
                    </ResponsiveContainer>
                )}
            </div>

            <RouterFormModal
                open={editing}
                onClose={() => setEditing(false)}
                initialValue={activeItem}
                saving={update.isPending}
                onSubmit={values => update.mutate(values)}
            />

            <Modal
                open={confirmDelete}
                onClose={() => setConfirmDelete(false)}
                actions={
                    <>
                        <button onClick={() => setConfirmDelete(false)} className="bg-pale px-4 h-10 rounded-lg">Cancel</button>
                        <button onClick={() => remove.mutate()} disabled={remove.isPending} className="bg-danger text-paper px-4 h-10 rounded-lg disabled:opacity-60">
                            {remove.isPending ? "Removing…" : "Remove router"}
                        </button>
                    </>
                }
            >
                <h3 className="text-lg font-semibold mb-2">Remove {activeItem?.name}?</h3>
                <p className="text-sm text-text/60">
                    The router disappears from the dashboard and stops being monitored. Its configuration on the
                    device itself is not wiped. Vouchers and sales history are kept.
                </p>
            </Modal>

        </div>
    )
}

export default Routers
