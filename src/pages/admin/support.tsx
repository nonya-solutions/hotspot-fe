import { useKept } from "../../hooks/kept"
import { useEffect, useMemo, useState } from "react"
import {
    Clock,
    ChartLineUp,
    WarningCircle,
    WifiSlash,
    MagnifyingGlass,
    WifiHigh,
} from "@phosphor-icons/react"
import {
    ResponsiveContainer,
    AreaChart,
    Area,
    XAxis,
    YAxis,
    Tooltip,
} from "recharts"
import StatCard from "../../components/StatCard"
import { PaginationControls } from "../../components/Table"
import { channelLabel } from "../../utils/channel"
import { SkeletonChart } from "../../components/Skeleton"
import { SkeletonStatCards, SkeletonRows } from "../../components/PageSkeletons"

interface SearchResultItem {
    id: number
    code: string
    paymentMethod: string
    customerName: string
    phone?: string
    macAddress?: string
    deviceName?: string
    packageLabel: string
    relativeTime: string
    loggedIn: boolean
}

interface AlertListItem {
    id: number
    name: string
    phone: string
    packageLabel: string
    paymentMethod: string
    purchasedLabel: string
    hoursSincePurchase: number
    code: string
}

interface TimeSeriesPoint {
    label: string
    value: number | null
}

interface SupportStats {
    avgLoginTimeLabel: string
    loginRate: number
    totalSold: number
    neverLoggedIn: number
    expiredToday: number
}

interface SupportOverview {
    stats: SupportStats
    results: SearchResultItem[]
    alerts: AlertListItem[]
    alertsTotal: number
    alertsUrgent: number
    loginSeries: TimeSeriesPoint[]
    total: number
}

/** Rows per page in both lists; the server pages the search the same way. */
const PER_PAGE = 6

const chartTooltipStyle = {
    contentStyle: { background: "transparent", border: "none", padding: 0 },
    wrapperStyle: { maxWidth: "min(90vw, 280px)", whiteSpace: "normal" },
    wrapperClassName: "!bg-overlay !border-0 !ring-1 !ring-text/10 !text-text !rounded-lg !text-xs !px-3 !py-2 !shadow-md !max-w-[min(90vw,280px)]",
}

const SupportHub = () => {
    const [query, setQuery] = useState("")
    const [overview, setOverview] = useState<SupportOverview | null>(null)

    const { loading } = useKept<SupportOverview>("support/overview", setOverview)

    const results = overview?.results ?? []
    const loginSeries = overview?.loginSeries ?? []
    // Days with nobody to measure sit at zero, so the line is always drawn;
    // the tooltip tells them apart.
    const loginLine = loginSeries.map(p => ({ label: p.label, value: p.value ?? 0, empty: p.value === null }))
    const stats = overview?.stats

    // Typing filters the recent ones at once; the server then looks through
    // every connection.
    const typed = query.trim()
    const [asked, setAsked] = useState("")
    const [page, setPage] = useState(1)
    const [found, setFound] = useState<{ q: string; page: number; rows: SearchResultItem[]; total: number } | null>(null)
    useEffect(() => {
        const t = setTimeout(() => setAsked(typed), 350)
        return () => clearTimeout(t)
    }, [typed])
    // The first page with nothing typed comes with the overview.
    const needed = typed !== "" || page > 1
    const search = useKept<{ results: SearchResultItem[]; total: number }>(
        `support/search?q=${encodeURIComponent(asked)}&page=${page}`,
        d => setFound({ q: asked, page, rows: d.results ?? [], total: d.total ?? 0 }),
        { enabled: needed && asked === typed },
    )
    const answered = needed && found?.q === typed && found.page === page
    const searchFailed = needed && typed === asked && !answered && !search.loading
    const searching = needed && !answered && !searchFailed
    const totalFound = needed ? (found?.q === typed ? found.total : 0) : overview?.total ?? 0
    const foundPages = Math.ceil(totalFound / PER_PAGE)

    // Never Connected: the first page comes with the overview, like the search.
    const [alertPage, setAlertPage] = useState(1)
    const [moreAlerts, setMoreAlerts] = useState<{ page: number; alerts: AlertListItem[]; total: number; urgent: number } | null>(null)
    const alertsAsked = useKept<{ alerts: AlertListItem[]; total: number; urgent: number }>(
        `support/alerts?page=${alertPage}`,
        d => setMoreAlerts({ ...d, page: alertPage }),
        { enabled: alertPage > 1 },
    )
    const later = alertPage > 1 && moreAlerts?.page === alertPage ? moreAlerts : null
    // While a page loads, the one before it stays.
    const alerts = (alertPage > 1 ? later ?? moreAlerts : null)?.alerts ?? overview?.alerts ?? []
    const alertsTotal = later?.total ?? overview?.alertsTotal ?? 0
    const alertsUrgent = later?.urgent ?? overview?.alertsUrgent ?? 0
    const alertPages = Math.max(1, Math.ceil(alertsTotal / PER_PAGE))
    // People connect while you read, so the last page can disappear.
    useEffect(() => { if (later && alertPage > alertPages) setAlertPage(alertPages) }, [later, alertPage, alertPages])

    const filteredResults = useMemo(() => {
        if (!typed && page === 1) return results.slice(0, PER_PAGE)
        // While the next page loads, the one before it stays.
        if (found?.q === typed) return found.rows
        if (!typed) return results.slice(0, PER_PAGE)
        const q = typed.toLowerCase()
        return results.filter(r =>
            [r.code, r.customerName, r.phone, r.deviceName, r.macAddress].some(f => (f ?? "").toLowerCase().includes(q))
        )
    }, [typed, page, results, found])


    return (
        <div className="flex flex-col gap-5 sm:gap-6">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
                <h3 className="text-xl font-bold">Support Intelligence Hub</h3>
                <p className="text-sm text-text/50">Monitor and manage customer support operations</p>
            </div>

            {loading && !stats ? <SkeletonStatCards /> : <div className="flex flex-wrap gap-3">
                <StatCard
                    icon={<Clock size={16} weight="fill" />}
                    to="/admin/analytics" label="Avg. Login Time"
                    title={stats?.avgLoginTimeLabel ?? "--"}
                    caption="Avg time from getting a code to first login (30 d)"
                />
                <StatCard
                    icon={<ChartLineUp size={16} weight="fill" />}
                    to="/admin/analytics" label="Login Rate"
                    title={stats ? (stats.totalSold ? `${stats.loginRate}%` : "—") : "--"}
                    caption="Everyone in the last 30 days who got connected"
                />
                <StatCard
                    icon={<WarningCircle size={16} weight="fill" />}
                    to="/admin/vouchers" label="Never Logged In"
                    title={stats ? String(stats.neverLoggedIn) : "--"}
                    caption="From the last 7 days, never connected"
                />
                <StatCard
                    icon={<WifiSlash size={16} weight="fill" />}
                    to="/admin/vouchers" label="Expired Today"
                    title={stats ? String(stats.expiredToday) : "--"}
                    caption="Customers' time that ended today"
                />
            </div>}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-xl p-4 sm:p-5 flex flex-col gap-4 bg-pale">
                    <div>
                        <h3 className="text-base sm:text-lg font-semibold">Search</h3>
                        <p className="text-sm text-text/50">Looks through every connection, old and new.</p>
                    </div>

                    <div className="bg-field rounded-lg h-12 flex items-center px-4 gap-2 focus-within:ring-2 focus-within:ring-primary/30">
                        <MagnifyingGlass size={16} className="text-text/40" />
                        <input
                            className="bg-transparent outline-none w-full h-full text-sm"
                            placeholder="Phone / Code / Name / TxID / Device..."
                            value={query}
                            onChange={e => { setQuery(e.target.value); setPage(1) }}
                        />
                    </div>

                    <div className="flex items-center gap-2 text-xs text-text/40">
                        <WifiHigh size={12} />
                        <span className="uppercase tracking-wide">{typed ? "Results" : "Recent"}</span>
                        {searching && <span>Searching…</span>}
                    </div>

                    <div className="flex flex-col divide-y divide-text/10 -mt-2">
                        {(loading || searching) && filteredResults.length === 0 && <div className="-mx-4"><SkeletonRows rows={4} /></div>}
                        {filteredResults.map(item => (
                            <button
                                type="button"
                                key={`${item.paymentMethod}-${item.id}`}
                                className="flex items-start justify-between gap-3 py-3 text-left hover:bg-text/[0.04] -mx-1 px-1 rounded-lg"
                            >
                                <div className="flex flex-col gap-1 min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="text-sm font-medium font-mono break-all">{item.code}</span>
                                        <span className="text-[11px] px-2 py-0.5 rounded-lg bg-text/10 text-text/60">
                                            {channelLabel(item.paymentMethod)}
                                        </span>
                                    </div>
                                    {item.customerName && <div className="text-sm text-text/70 truncate">{item.customerName}</div>}
                                    <div className="text-xs text-text/40">
                                        {item.packageLabel} · {item.relativeTime}
                                    </div>
                                    {(item.deviceName || item.macAddress) && (
                                        <div className="text-xs text-text/40 truncate">
                                            {item.deviceName}{item.deviceName && item.macAddress && " · "}
                                            {item.macAddress && <span className="font-mono">{item.macAddress}</span>}
                                        </div>
                                    )}
                                </div>
                                <span className={`shrink-0 text-xs px-2 py-1 rounded-lg whitespace-nowrap ${item.loggedIn ? "bg-primary/10 text-primary" : "bg-text/[0.06] text-text/50"}`}>
                                    {item.loggedIn ? "Logged in" : "Not logged in"}
                                </span>
                            </button>
                        ))}
                        {searchFailed && <div className="py-6 text-center text-sm text-text/40">Couldn't search all connections. Check your internet and try again.</div>}
                        {filteredResults.length === 0 && !loading && !searching && !searchFailed && (
                            <div className="py-6 text-center text-sm text-text/40">{typed ? "No matches found" : "No connections yet"}</div>
                        )}
                    </div>
                    {foundPages > 1 && (
                        <div className="mt-auto"><PaginationControls currentPage={page} totalPages={foundPages} onPageChange={setPage} pageSize={PER_PAGE} totalRows={totalFound} /></div>
                    )}
                </div>

                <div className="rounded-xl p-4 sm:p-5 flex flex-col gap-4 bg-pale">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <span className="text-danger">⚠</span>
                            <h3 className="text-base sm:text-lg font-semibold">Never Connected</h3>
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="text-xs px-2.5 py-1 rounded-lg bg-text/10 text-text/60">
                                {alertsTotal} total
                            </span>
                            <span className="text-xs px-2.5 py-1 rounded-lg bg-danger/10 text-danger">
                                {alertsUrgent} &gt;24h
                            </span>
                        </div>
                    </div>
                    <p className="text-sm text-text/50 -mt-2">
                        Vouchers, free access and PPPoE from the last 7 days that never connected. Click a row for details.
                    </p>

                    <div className="flex flex-col gap-3">
                        {loading && alerts.length === 0 && <div className="-mx-4"><SkeletonRows rows={3} icon /></div>}
                        {alerts.map(item => {
                            const isUrgent = item.hoursSincePurchase >= 24
                            return (
                                <button
                                    type="button"
                                    key={`${item.paymentMethod}-${item.id}`}
                                    className="flex items-start p-3 sm:p-4 rounded-lg bg-danger/5 hover:bg-danger/10 text-left"
                                >
                                    <div className="flex items-start gap-3 min-w-0 flex-1">
                                        <WifiSlash size={16} className="text-danger mt-1 shrink-0" />
                                        <div className="flex flex-col gap-1 min-w-0 flex-1">
                                            <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                                                <span className="text-sm font-medium">
                                                    {item.name || item.phone || "Unknown customer"}
                                                    {item.name && item.phone && <span className="text-text/50 font-normal"> · {item.phone}</span>}
                                                </span>
                                                <span className="text-xs text-text/50 font-mono">{item.code}</span>
                                            </div>
                                            <div className="flex flex-wrap items-center gap-2 text-xs text-text/50">
                                                <span>{item.packageLabel}</span>
                                                <span>·</span>
                                                <span className="px-2 py-0.5 rounded-lg bg-text/10">{channelLabel(item.paymentMethod)}</span>
                                            </div>
                                            <div className={`text-xs ${isUrgent ? "text-danger" : "text-amber-500"}`}>
                                                {item.purchasedLabel}
                                            </div>
                                        </div>
                                    </div>
                                </button>
                            )
                        })}
                        {alerts.length === 0 && !loading && (
                            <div className="py-6 text-center text-sm text-text/40">No alerts</div>
                        )}
                    </div>
                    {alertPages > 1 && (
                        <div className="mt-auto"><PaginationControls currentPage={alertPage} totalPages={alertPages} onPageChange={setAlertPage} pageSize={PER_PAGE} totalRows={alertsTotal} />{alertsAsked.loading && <p className="text-xs text-text/40 pt-2">Loading…</p>}</div>
                    )}
                </div>
            </div>

            <div className="rounded-xl flex flex-col md:flex-row overflow-hidden bg-pale">
                <div className="flex-1 min-w-0 p-4 sm:p-5">
                    <div className="flex items-center gap-2 mb-1">
                        <Clock size={16} className="text-text/60" />
                        <h3 className="font-semibold">Avg. Time to First Login</h3>
                    </div>
                    <p className="text-sm text-text/40 mb-4">Online purchases and free access, last 7 days.</p>

                    <div className="text-danger">
                        {loading && !overview ? <SkeletonChart height={240} /> : !loginSeries.some(p => p.value !== null) ? (
                            <p className="h-[220px] flex items-center justify-center text-sm text-text/40">Nothing to measure yet</p>
                        ) : (
                            <ResponsiveContainer width="100%" height={220}>
                                <AreaChart data={loginLine} margin={{ left: 0, right: 8, top: 8 }}>
                                    <defs>
                                        <linearGradient id="dangerFill" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="0%" stopColor="currentColor" stopOpacity={0.35} />
                                            <stop offset="100%" stopColor="currentColor" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <XAxis dataKey="label" axisLine={{ stroke: "currentColor", strokeOpacity: 0.2 }} tickLine={false} fontSize={12} stroke="currentColor" opacity={0.4} />
                                    <YAxis
                                        axisLine={{ stroke: "currentColor", strokeOpacity: 0.2 }}
                                        tickLine={false}
                                        fontSize={12}
                                        stroke="currentColor"
                                        opacity={0.4}
                                        tickFormatter={v => `${v}m`}
                                    />
                                    <Tooltip
                                        cursor={false}
                                        {...chartTooltipStyle}
                                        formatter={(value, _name, item) => [item.payload?.empty ? "Nothing to measure" : `${value} min`, "Average"]}
                                    />
                                    <Area
                                        type="monotone"
                                        dataKey="value"
                                        stroke="currentColor"
                                        strokeWidth={2}
                                        fill="url(#dangerFill)"
                                        dot={{ r: 3, fill: "currentColor", strokeWidth: 0 }}
                                        activeDot={{ r: 5 }}
                                    />
                                </AreaChart>
                            </ResponsiveContainer>
                        )}
                    </div>
                </div>

                <div className="md:w-48 bg-text/[0.03] border-t border-text/10 md:border-t-0 md:border-l px-4 py-3 sm:p-5 flex flex-row items-baseline justify-between md:flex-col md:items-start md:justify-center gap-1">
                    <span className="text-xs text-text/40">30-day average</span>
                    <span className="text-2xl md:text-3xl font-semibold">{stats?.avgLoginTimeLabel ?? "--"}</span>
                </div>
            </div>
        </div>
    )
}

export default SupportHub
