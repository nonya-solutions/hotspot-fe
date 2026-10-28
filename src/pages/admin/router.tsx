import {
    ClockCounterClockwiseIcon,
    PulseIcon,
    UsersIcon,
    HardDrivesIcon,
} from "@phosphor-icons/react"
import { useEffect, useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Get } from "../../api/index"
import RouterFormModal, { RouterFormValues } from "../../forms/routers"
import StatCard from "../../components/StatCard"
import { Base } from "../../components/core"
import {
    ResponsiveContainer,
    AreaChart,
    Area,
    LineChart,
    Line,
    XAxis,
    YAxis,
    Tooltip,
} from "recharts"

/* ============================================================================
 * Types
 * ==========================================================================*/

export type RouterStatus = "online" | "offline"

export interface Router extends Base {
    name: string
    brand: string
    model: string
    ipAddress: string
    username: string
    status: RouterStatus
    cpuLoad: number
    uptimeSeconds: number
    isActive: boolean
}

export interface DashboardStatPoint {
    time: string
    cpu: number
    memory: number
    download: number
    upload: number
    activeUsers: number
}

export interface DashboardRouterSummary {
    id: number
    name: string
}

/**
 * Shape of GET /router/dashboard - mirrors RouterService.GetDashboard on the
 * Go backend (router.go). One endpoint, one call, everything this page needs.
 */
export interface RouterDashboard {
    hasRouter: boolean
    connected: boolean
    cmd?: string
    router: DashboardRouterSummary | null
    stats: DashboardStatPoint[]
}

/* ============================================================================
 * Services
 *
 * Split by responsibility even though they live in one file: a query-key
 * module (so keys are defined once, not restrung at every call site), and
 * a data-access module (the actual Get call). Both are thin on purpose -
 * this page only reads data, no mutations.
 * ==========================================================================*/

const routerQueryKeys = {
    dashboard: ["router", "dashboard"] as const,
}

const routerDashboardService = {
    /**
     * GET /router/dashboard
     * Single endpoint backing this entire page - see GetDashboard in the
     * Go router module.
     */
    getDashboard: () => Get<RouterDashboard>("router/dashboard"),
}

/* ============================================================================
 * Helpers
 * ==========================================================================*/

const formatBytes = (bytes: number) => {
    if (bytes >= 1_073_741_824) return `${(bytes / 1_073_741_824).toFixed(2)} GB`
    if (bytes >= 1_048_576) return `${(bytes / 1_048_576).toFixed(2)} MB`
    if (bytes >= 1_024) return `${(bytes / 1_024).toFixed(2)} KB`
    return `${bytes} B`
}

const formatUptimeWithSeconds = (seconds: number) => {
    if (!seconds) return "0s"
    const days = Math.floor(seconds / 86400)
    const hours = Math.floor((seconds % 86400) / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const secs = Math.floor(seconds % 60)

    if (days > 0) return `${days}d${hours}h${minutes}m${secs}s`
    if (hours > 0) return `${hours}h${minutes}m${secs}s`
    if (minutes > 0) return `${minutes}m${secs}s`
    return `${secs}s`
}

let nextId = 2

/* ============================================================================
 * Page
 * ==========================================================================*/

const Routers = () => {
    const [modalOpen, setModalOpen] = useState(false)
    const [editingRouter] = useState<Router | null>(null)
    const chartTooltipStyle = {
        contentStyle: { background: "transparent", border: "none", padding: 0 },
        wrapperStyle: { maxWidth: "min(90vw, 280px)", whiteSpace: "normal" },
        wrapperClassName: "!bg-pale !text-text !border !border-text/10 !rounded-lg !text-xs !px-3 !py-2 !shadow-lg !max-w-[min(90vw,280px)]",
    }

    const { data: dashboardRes, isLoading } = useQuery({
        queryKey: routerQueryKeys.dashboard,
        queryFn: routerDashboardService.getDashboard,
    })

    const dashboard = dashboardRes?.data

    const [localRouters, setLocalRouters] = useState<Router[]>([])

    useEffect(() => {
        if (!dashboard?.router) return
        setLocalRouters([{
            ID: dashboard.router.id,
            name: dashboard.router.name,
            brand: "",
            model: "",
            ipAddress: "",
            username: "",
            status: dashboard.connected ? "online" : "offline",
            cpuLoad: 0,
            uptimeSeconds: 0,
            isActive: true,
        }])
    }, [dashboard?.router, dashboard?.connected])

    const routers = localRouters

    const timeSeriesData: DashboardStatPoint[] =
        dashboard?.stats && dashboard.stats.length > 0
            ? dashboard.stats
            : [{ time: "now", cpu: 0, memory: 0, download: 0, upload: 0, activeUsers: 0 }]

    // Live uptime counter - seeded locally; swap to a real uptime field on
    // RouterDashboard once the backend reports one.
    const [systemUptime, setSystemUptime] = useState(0)

    useEffect(() => {
        const timer = setInterval(() => {
            setSystemUptime(prev => prev + 1)
        }, 1000)
        return () => clearInterval(timer)
    }, [])

    const handleSubmit = (values: RouterFormValues) => {
        // No create/update mutation endpoint exists yet (this page only
        // consumes GET /router/dashboard) - stays local state for now.
        if (editingRouter) {
            setLocalRouters(prev =>
                prev.map(r =>
                    r.ID === editingRouter.ID
                        ? {
                            ...r,
                            name: values.name,
                            brand: values.brand,
                            model: values.model,
                            ipAddress: values.ipAddress,
                            username: values.username,
                            isActive: values.isActive,
                        }
                        : r
                )
            )
        } else {
            setLocalRouters(prev => [
                ...prev,
                {
                    ID: nextId++,
                    name: values.name,
                    brand: values.brand,
                    model: values.model,
                    ipAddress: values.ipAddress,
                    username: values.username,
                    isActive: values.isActive,
                    status: "offline",
                    cpuLoad: 0,
                    uptimeSeconds: 0,
                },
            ])
        }
        setModalOpen(false)
    }

    /* ---------- Derived stats from live telemetry ---------- */
    const latestStat = timeSeriesData[timeSeriesData.length - 1]
    const stats = useMemo(() => {
        const total = routers.length
        const online = routers.filter(r => r.status === "online").length
        const avgCpu = latestStat?.cpu ?? 0
        const activeUsers = latestStat?.activeUsers ?? 0
        const memoryUsage = latestStat?.memory != null ? `${latestStat.memory.toFixed(1)}%` : "0%"
        return { total, online, avgCpu, activeUsers, memoryUsage }
    }, [routers, latestStat])

    return (
        <div className="flex flex-col gap-6">
            <div className="flex items-start justify-between gap-4">
                <div>
                    <h3 className="text-xl font-semibold">Routers</h3>
                    <p className="text-sm text-text/40">
                        Manage your network infrastructure. Add, configure, and monitor your physical routers.
                        {isLoading && " (loading...)"}
                    </p>
                </div>
            </div>

            {dashboard?.hasRouter === false && (
                <div className="rounded-lg border border-text/10 p-4 text-sm text-text/70">
                    No router connected yet. Add one to get started.
                </div>
            )}

            <div className="flex flex-wrap gap-3">
                <StatCard
                    icon={<ClockCounterClockwiseIcon size={18} weight="fill" />}
                    label="Uptime"
                    title={formatUptimeWithSeconds(systemUptime)}
                    caption="Live system uptime"
                />
                <StatCard
                    icon={<UsersIcon size={18} weight="fill" />}
                    label="Active Users"
                    title={String(stats.activeUsers)}
                    caption="Currently connected"
                />
                <StatCard
                    icon={<PulseIcon size={18} weight="fill" />}
                    label="CPU Load"
                    title={`${stats.avgCpu}%`}
                    caption="Across active routers"
                />
                <StatCard
                    icon={<HardDrivesIcon size={18} weight="fill" />}
                    label="Memory Usage"
                    title={stats.memoryUsage}
                    caption="RAM utilization"
                />
            </div>

            <div className="flex flex-col gap-4">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {/* CPU & Memory Usage */}
                    <div className="rounded-lg border border-text/10 p-4 text-text">
                        <p className="text-sm font-medium mb-3">CPU & Memory Usage</p>
                        <ResponsiveContainer width="100%" height={224}>
                            <AreaChart data={timeSeriesData}>
                                <defs>
                                    <linearGradient id="cpuGradient" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#10B981" stopOpacity={0.25} />
                                        <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                                    </linearGradient>
                                    <linearGradient id="memoryGradient" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#06B6D4" stopOpacity={0.25} />
                                        <stop offset="95%" stopColor="#06B6D4" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <XAxis dataKey="time" tick={{ fontSize: 11, fill: "currentColor" }} axisLine={false} tickLine={false} />
                                <YAxis tick={{ fontSize: 11, fill: "currentColor" }} axisLine={false} tickLine={false} domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} unit="%" />
                                <Tooltip
                                    cursor={false}
                                    {...chartTooltipStyle}
                                    formatter={(v, name) => [
                                        `${Number(v).toFixed(2)}%`,
                                        String(name) === "cpu" ? "CPU Load" : "Memory Usage",
                                    ]}
                                />
                                <Area type="stepAfter" dataKey="cpu" stroke="#10B981" strokeWidth={2} fillOpacity={1} fill="url(#cpuGradient)" name="cpu" />
                                <Area type="stepAfter" dataKey="memory" stroke="#06B6D4" strokeWidth={2} fillOpacity={1} fill="url(#memoryGradient)" name="memory" />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>

                    {/* Network Traffic Rate */}
                    <div className="rounded-lg border border-text/10 p-4 text-text flex flex-col justify-between">
                        <p className="text-sm font-medium mb-3">Network Traffic Rate</p>
                        <ResponsiveContainer width="100%" height={192}>
                            <LineChart data={timeSeriesData}>
                                <XAxis dataKey="time" tick={{ fontSize: 11, fill: "currentColor" }} axisLine={false} tickLine={false} />
                                <YAxis tick={{ fontSize: 11, fill: "currentColor" }} axisLine={false} tickLine={false} tickFormatter={(v) => formatBytes(v)} />
                                <Tooltip
                                    cursor={false}
                                    {...chartTooltipStyle}
                                    formatter={(v, name) => [formatBytes(Number(v)), String(name)]}
                                />
                                <Line type="stepAfter" dataKey="download" stroke="#F97316" strokeWidth={2} dot={false} name="Download" />
                                <Line type="stepAfter" dataKey="upload" stroke="#A855F7" strokeWidth={2} strokeDasharray="4 4" dot={false} name="Upload" />
                            </LineChart>
                        </ResponsiveContainer>
                        <div className="flex items-center justify-center gap-6 pt-2 text-xs">
                            <div className="flex items-center gap-2">
                                <span className="w-2.5 h-2.5 rounded-sm bg-[#F97316]"></span>
                                <span className="text-text/70">Download</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="w-2.5 h-2.5 rounded-sm bg-[#A855F7]"></span>
                                <span className="text-text/70">Upload</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Active Users Over Time */}
                <div className="rounded-lg border border-text/10 p-4 text-text">
                    <p className="text-sm font-medium mb-3">Active Users Over Time</p>
                    <ResponsiveContainer width="100%" height={256}>
                        <AreaChart data={timeSeriesData}>
                            <defs>
                                <linearGradient id="usersGradient" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#EC4899" stopOpacity={0.3} />
                                    <stop offset="95%" stopColor="#EC4899" stopOpacity={0.02} />
                                </linearGradient>
                            </defs>
                            <XAxis dataKey="time" tick={{ fontSize: 11, fill: "currentColor" }} axisLine={false} tickLine={false} />
                            <YAxis tick={{ fontSize: 11, fill: "currentColor" }} axisLine={false} tickLine={false} domain={[0, 36]} ticks={[0, 9, 18, 27, 36]} />
                            <Tooltip cursor={false} {...chartTooltipStyle} formatter={(v) => [Number(v), "Active Users"]} />
                            <Area type="monotone" dataKey="activeUsers" stroke="#EC4899" strokeWidth={2} fillOpacity={1} fill="url(#usersGradient)" />
                        </AreaChart>
                    </ResponsiveContainer>
                </div>
            </div>

            <RouterFormModal
                open={modalOpen}
                onClose={() => setModalOpen(false)}
                onSubmit={handleSubmit}
                initialValue={editingRouter}
            />
        </div>
    )
}

export default Routers