import { isLive } from "../../live/stream"
import {
    ArrowsClockwiseIcon,
    ClockCounterClockwiseIcon,
    HardDrivesIcon,
    PencilSimpleIcon,
    PulseIcon,
    TicketIcon,
    BrowserIcon,
    UsersIcon,
} from "@phosphor-icons/react"
import { useEffect, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Area, AreaChart, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import RouterFormModal from "../../forms/routers"
import Dropdown from "../../components/Dropdown"
import StatCard from "../../components/StatCard"
import { SkeletonChart } from "../../components/Skeleton"
import { SkeletonStatCards } from "../../components/PageSkeletons"
import AddRouterFlow from "../../components/AddRouterFlow"
import RouterLocationCard from "../../components/RouterLocationCard"
import { DashboardStatPoint, routerApi, unwrap, useRouters } from "../../api/routers"
import { useRouterStore } from "../../store/router"
import { formatBytes, formatUptime } from "../../utils/format"
import { notifyError, notifySuccess } from "../../utils/notify"

const chartTooltipStyle = {
    contentStyle: { background: "transparent", border: "none", padding: 0 },
    wrapperClassName: "!bg-overlay !border-0 !ring-1 !ring-text/10 !text-text !rounded-lg !text-xs !px-3 !py-2 !shadow-md",
}

/** Same clock as every other time in the app, whatever the phone is set to. */
const clockTime = (at: unknown) =>
    new Date(Number(at)).toLocaleTimeString("en-GB", { timeZone: "Africa/Kampala", hour: "2-digit", minute: "2-digit" })

/** A real time axis, so minutes without readings take up their own space. */
const timeAxis = {
    dataKey: "at",
    type: "number" as const,
    scale: "time" as const,
    domain: ["dataMin", "dataMax"] as [string, string],
    tickFormatter: clockTime,
}

/** Readings come every 30s; a longer silence is drawn as a break. */
const GAP_MS = 100_000
type ChartPoint = { at: number } & Partial<Omit<DashboardStatPoint, "at">>
const withBreaks = (points: DashboardStatPoint[]): ChartPoint[] =>
    points.flatMap((p, i) => {
        const at = p.at ?? 0
        const before = points[i - 1]?.at
        return before && at - before > GAP_MS ? [{ at: before + 1 }, { ...p, at }] : [{ ...p, at }]
    })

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

/** readOnly (Hotspot Managers): look only, nothing to sync, edit or set up. */
const Routers = ({ readOnly = false }: { readOnly?: boolean }) => {
    const queryClient = useQueryClient()
    // A manager's choice stays on this page: the app-wide one would also
    // narrow their vouchers and collections to that router.
    const [picked, setPicked] = useState<number | null>(null)
    const chosen = useRouterStore(s => s.activeRouterId)
    const routersQuery = useRouters()
    const routers = routersQuery.data?.routers ?? []
    const activeRouterId = readOnly ? picked ?? routers[routers.length - 1]?.id ?? null : chosen // oldest first, like the header
    const activeItem = routers.find(r => r.id === activeRouterId) ?? null

    const [editing, setEditing] = useState(false)

    // Telemetry is sampled by the backend every 30s. Each sample arrives
    // on the live stream and refreshes this query; the timer is only the
    // fallback while the stream is down.
    const dashboardQuery = useQuery({
        queryKey: ["router", "dashboard", activeRouterId],
        queryFn: () => unwrap(routerApi.dashboard(readOnly ? activeRouterId : null)),
        enabled: !readOnly || !routersQuery.isLoading,
        // Router events go to the owner only, so managers use the timer.
        refetchInterval: q => (readOnly || (q.state.data?.connected && !isLive()) ? 30_000 : false),
    })
    const dashboard = dashboardQuery.data
    const loading = dashboardQuery.isLoading || (readOnly && routersQuery.isLoading)
    const connected = Boolean(dashboard?.connected)

    // Uptime ticks locally between refreshes, seeded from the router.
    const [uptime, setUptime] = useState(0)
    useEffect(() => {
        setUptime(dashboard?.uptimeSeconds ?? 0)
        if (!dashboard?.uptimeSeconds) return
        const t = setInterval(() => setUptime(u => u + 1), 1000)
        return () => clearInterval(t)
    }, [dashboard?.uptimeSeconds])

    const online = Boolean(dashboard?.online)
    // Connected but too busy to reply: the numbers are not from now.
    const fresh = online && dashboard?.answering !== false
    const readings = (dashboard?.stats ?? []).filter(p => p.at)
    const series = withBreaks(readings)
    // No readings yet: show a dash, not a zero that was never measured.
    const latest = readings.length ? readings[readings.length - 1] : null
    const when = (now: string) => !latest ? "No readings yet" : fresh ? now : "When it last checked in"
    const period = fresh || !latest ? "last 30 min" : online ? "up to its last reply" : "before it went offline"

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

    const sync = useMutation({
        mutationFn: () => unwrap(routerApi.syncVouchers(activeRouterId!)),
        onSuccess: (d) => {
            notifySuccess(d.pending > 0
                ? `${d.provisioned} voucher(s) sent to the router, ${d.pending} still waiting`
                : `${d.provisioned} voucher(s) sent — all your vouchers are on the router`)
            invalidate()
        },
        onError: (e: Error) => notifyError(e.message),
    })

    const pushPortal = useMutation({
        mutationFn: () => unwrap(routerApi.pushPortal(activeRouterId!)),
        onSuccess: () => notifySuccess("Login page updated on the router. Reload it on your phone to see it."),
        onError: (e: Error) => notifyError(e.message),
    })

    const maxUsers = Math.max(4, ...readings.map(p => p.activeUsers))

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
                        {[activeItem?.location].filter(Boolean).join(" · ") || "Live health and traffic for the selected router"}
                        {dashboard?.lastSeen && ` · last checked in ${dashboard.lastSeen}`}
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    {readOnly && routers.length > 1 && (
                        <Dropdown
                            variant="compact"
                            className="!h-10"
                            value={String(activeRouterId ?? "")}
                            onChange={v => setPicked(Number(v))}
                            options={routers.map(r => ({ value: String(r.id), label: r.name }))}
                        />
                    )}
                    <button
                        onClick={() => { dashboardQuery.refetch(); routersQuery.refetch() }}
                        className="h-10 px-3 rounded-lg flex items-center gap-2 text-sm bg-text/[0.04]"
                    >
                        <ArrowsClockwiseIcon size={16} className={dashboardQuery.isFetching ? "animate-spin" : ""} /> Refresh
                    </button>
                    {!readOnly && <>
                    <button
                        onClick={() => sync.mutate()}
                        disabled={!online || sync.isPending}
                        title={online ? "Send any vouchers made for this router to it now" : "The router needs to be online for this"}
                        className="h-10 px-3 rounded-lg flex items-center gap-2 text-sm disabled:opacity-50 bg-text/[0.04]"
                    >
                        <TicketIcon size={16} /> {sync.isPending ? "Syncing…" : "Sync vouchers"}
                    </button>
                    <button
                        onClick={() => pushPortal.mutate()}
                        disabled={!online || pushPortal.isPending}
                        title={online ? "Put the latest login page and free-trial setting on this router now" : "The router needs to be online for this"}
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
                    </>}
                </div>
            </div>

            {!readOnly && <RouterLocationCard key={activeRouterId} routerId={activeRouterId} />}

            {/* Set up, but the backend can't reach it right now */}
            {dashboard && connected && !dashboard.online && (
                <div className="rounded-lg bg-orange-400/10 p-4 text-sm text-orange-400">
                    We haven't heard from this router since {dashboard.lastSeen ?? "it was set up"}. Make sure it is
                    switched on and connected to the internet, then wait a minute. If it stays offline, restart the
                    router. The numbers below are from the last time it checked in.
                </div>
            )}

            {/* Connected, but not replying to our checks */}
            {online && !fresh && (
                <div className="rounded-lg bg-text/[0.04] p-4 text-sm text-text/70">
                    This router is connected, but it isn't replying to our checks right now, usually because it is busy.
                    Customers can keep browsing. The numbers below are from {dashboard?.lastSeen ?? "before"}.
                </div>
            )}

            {readOnly && dashboard && !connected && (
                <div className="rounded-lg bg-text/[0.04] p-4 text-sm text-text/70">
                    {dashboard.hasRouter ? "This router isn't connected to NonyFi yet. The owner can finish setting it up." : "No routers have been added yet."}
                </div>
            )}

            {/* Not connected: show how to connect this router */}
            {!readOnly && dashboard && !connected && (
                <div className="rounded-xl p-4 sm:p-5 bg-pale">
                    <AddRouterFlow key={activeRouterId ?? 0} start="connect" poll={false} onConnected={() => dashboardQuery.refetch()} />
                </div>
            )}

            {/* Stat cards */}
            {loading ? (
                <SkeletonStatCards />
            ) : (
                <div className="flex flex-wrap gap-3">
                    <StatCard icon={<ClockCounterClockwiseIcon size={18} weight="fill" />} label="Uptime" title={fresh ? formatUptime(uptime) : "—"} caption={fresh ? "Since the router last booted" : online ? "Waiting for the router to reply" : "Router offline"} />
                    <StatCard icon={<UsersIcon size={18} weight="fill" />} to={readOnly ? undefined : "/admin/analytics"} label="Active users" title={latest ? String(latest.activeUsers) : "—"} caption={when("Logged into the hotspot now")} />
                    <StatCard icon={<PulseIcon size={18} weight="fill" />} to={readOnly ? undefined : "/admin/analytics"} label="CPU load" title={latest ? `${Math.round(latest.cpu)}%` : "—"} caption={when("Right now")} />
                    <StatCard icon={<HardDrivesIcon size={18} weight="fill" />} to={readOnly ? undefined : "/admin/analytics"} label="Memory" title={latest ? `${latest.memory.toFixed(1)}%` : "—"} caption={when("Memory in use")} />
                </div>
            )}

            {/* Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-xl p-4 text-text bg-pale">
                    <p className="text-sm font-medium mb-3">CPU & memory ({period})</p>
                    {loading ? <SkeletonChart height={224} /> : (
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
                                <XAxis {...timeAxis} tick={{ fontSize: 11, fill: "currentColor" }} axisLine={{ stroke: "currentColor", strokeOpacity: 0.2 }} tickLine={false} minTickGap={24} />
                                <YAxis tick={{ fontSize: 11, fill: "currentColor" }} axisLine={{ stroke: "currentColor", strokeOpacity: 0.2 }} tickLine={false} domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} unit="%" width={44} />
                                <Tooltip cursor={false} {...chartTooltipStyle} labelFormatter={clockTime} formatter={(v, name) => [`${Number(v).toFixed(1)}%`, name === "cpu" ? "CPU" : "Memory"]} />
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
                    <p className="text-sm font-medium mb-3">Hotspot traffic rate ({period})</p>
                    {loading ? <SkeletonChart height={224} /> : (
                        <ResponsiveContainer width="100%" height={224}>
                            <LineChart data={series}>
                                <XAxis {...timeAxis} tick={{ fontSize: 11, fill: "currentColor" }} axisLine={{ stroke: "currentColor", strokeOpacity: 0.2 }} tickLine={false} minTickGap={24} />
                                <YAxis tick={{ fontSize: 11, fill: "currentColor" }} axisLine={{ stroke: "currentColor", strokeOpacity: 0.2 }} tickLine={false} tickFormatter={v => `${formatBytes(v)}/s`} width={72} />
                                <Tooltip cursor={false} {...chartTooltipStyle} labelFormatter={clockTime} formatter={(v, name) => [`${formatBytes(Number(v))}/s`, String(name)]} />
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
                <p className="text-sm font-medium mb-3">Active users ({period})</p>
                {loading ? <SkeletonChart height={220} /> : (
                    <ResponsiveContainer width="100%" height={220}>
                        <AreaChart data={series}>
                            <defs>
                                <linearGradient id="usersGradient" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="var(--chart-5)" stopOpacity={0.3} />
                                    <stop offset="95%" stopColor="var(--chart-5)" stopOpacity={0.02} />
                                </linearGradient>
                            </defs>
                            <XAxis {...timeAxis} tick={{ fontSize: 11, fill: "currentColor" }} axisLine={{ stroke: "currentColor", strokeOpacity: 0.2 }} tickLine={false} minTickGap={24} />
                            <YAxis tick={{ fontSize: 11, fill: "currentColor" }} axisLine={{ stroke: "currentColor", strokeOpacity: 0.2 }} tickLine={false} allowDecimals={false} domain={[0, maxUsers]} width={32} />
                            <Tooltip cursor={false} {...chartTooltipStyle} labelFormatter={clockTime} formatter={(v) => [Number(v), "Active users"]} />
                            <Area type="monotone" dataKey="activeUsers" stroke="var(--chart-5)" strokeWidth={2} fill="url(#usersGradient)" />
                        </AreaChart>
                    </ResponsiveContainer>
                )}
            </div>

            {!readOnly && <RouterFormModal
                open={editing}
                onClose={() => setEditing(false)}
                initialValue={activeItem}
                saving={update.isPending}
                onSubmit={values => update.mutate(values)}
            />}


        </div>
    )
}

export default Routers
