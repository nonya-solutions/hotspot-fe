import { useEffect, useMemo, useState } from "react"
import { useSearchParams } from "react-router"
import DatePicker from "../../components/DatePicker"
import StatCard from "../../components/StatCard"
import Skeleton from "../../components/Skeleton"
import List from "../../components/List"
import {
    CircleIcon,
    CurrencyDollarIcon,
    MoneyWavyIcon,
    TrendUpIcon,
    CaretDownIcon,
    UserIcon,
    ReceiptIcon,
} from "@phosphor-icons/react"
import {
    ResponsiveContainer,
    ComposedChart,
    Bar,
    Line,
    XAxis,
    YAxis,
    Tooltip,
} from "recharts"
import useDashboard from "../../hooks/dashboard"
import { formatUGX } from "../../components/core"
import { Sale } from "./sales"
import Dropdown from "../../components/Dropdown"
import { useAuthStore } from "../../store/auth"
import { useRouterStore } from "../../store/router"
import { useRouters } from "../../api/routers"
import { getCurrency } from "../../utils/currency"

/* -------------------------------------------------------------------------- */
/*                                   Types                                    */
/* -------------------------------------------------------------------------- */

interface OverviewDataPoint {
    date: string
    proceeds: number
    commission: number
    gross: number
}


/* -------------------------------------------------------------------------- */
/*                              Custom Tooltip                                */
/* -------------------------------------------------------------------------- */

interface CustomTooltipProps {
    active?: boolean
    payload?: Array<{
        payload: OverviewDataPoint
    }>
    label?: string
}

const CustomTooltip = ({ active, payload, label }: CustomTooltipProps) => {
    if (active && payload && payload.length) {
        const data = payload[0].payload
        return (
            <div className="rounded-xl bg-overlay p-3 text-xs flex flex-col gap-2 text-text shadow-md max-w-xs break-words">
                <p className="font-semibold text-text/80">{label}</p>
                <div className="flex flex-col gap-1.5 rounded-lg bg-pale p-2">
                    <div className="flex items-center justify-between gap-4">
                        <span className="flex items-center gap-1.5 text-text/60">
                            <span className="w-2 h-2 rounded-xs bg-[var(--chart-1)]" />
                            Agent Commission
                        </span>
                        <span className="font-mono font-medium">{getCurrency()} {data.commission.toLocaleString()}</span>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                        <span className="flex items-center gap-1.5 text-text/60">
                            <span className="w-2 h-2 rounded-xs bg-primary" />
                            Net Proceeds
                        </span>
                        <span className="font-mono font-medium">{getCurrency()} {data.proceeds.toLocaleString()}</span>
                    </div>
                </div>
                <div className="flex items-center justify-between gap-4 px-2 font-medium">
                    <span>Total (Gross)</span>
                    <span className="font-mono">{getCurrency()} {data.gross.toLocaleString()}</span>
                </div>
            </div>
        )
    }
    return null
}

/* -------------------------------------------------------------------------- */
/*                           Sub-Component Sections                           */
/* -------------------------------------------------------------------------- */

const rangeLabel = (start: string, end: string) => {
    if (!start) return "All time"
    const f = (v: string) => new Date(`${v}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" })
    return !end || end === start ? f(start) : `${f(start)} – ${f(end)}`
}

const OverviewSection = ({ startDate, endDate, data, channel, setChannel }: { startDate: string; endDate: string, data: OverviewDataPoint[], channel: string, setChannel: (v: string) => void }) => (
    <div className="min-w-0 lg:col-span-2 rounded-xl bg-pale p-5 sm:p-6 flex flex-col justify-between gap-4">
        <div className="flex items-center justify-between">
            <div>
                <h4 className="text-lg font-semibold">Overview</h4>
                <p className="text-xs text-text/40">{rangeLabel(startDate, endDate)}</p>
            </div>
            <div className="flex items-center gap-2">
                <Dropdown
                    variant="compact"
                    value={channel}
                    onChange={setChannel}
                    options={[
                        { value: "all", label: "All channels" },
                        { value: "voucher", label: "Vouchers" },
                        { value: "mobile", label: "Mobile money" },
                    ]}
                />
            </div>
        </div>

        {/* Chart with tight gaps between bars */}
        <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                    data={data}
                    barCategoryGap="1%"
                    margin={{ top: 10, right: 10, left: 10, bottom: 0 }}
                >
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: "currentColor" }} axisLine={{ stroke: "currentColor", strokeOpacity: 0.2 }} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: "currentColor" }} axisLine={{ stroke: "currentColor", strokeOpacity: 0.2 }} tickLine={false} width={48}
                        tickFormatter={(v: number) => new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 }).format(v)} />
                    <Tooltip content={<CustomTooltip />} cursor={false} />
                    <Bar dataKey="proceeds" fill="var(--chart-1)" maxBarSize={40} radius={[6, 6, 0, 0]} />
                    <Line type="monotone" dataKey="commission" stroke="var(--chart-3)" strokeWidth={2} strokeDasharray="4 4" dot={false} />
                    <Line type="monotone" dataKey="gross" stroke="var(--chart-4)" strokeWidth={2} dot={{ r: 3, fill: "var(--chart-4)" }} />
                </ComposedChart>
            </ResponsiveContainer>
        </div>

        {/* Legend */}
        <div className="flex items-center justify-center gap-6 pt-2 text-xs text-text/60">
            <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-xs bg-[var(--chart-1)]" />
                <span>Proceeds</span>
            </div>
            <div className="flex items-center gap-2">
                <span className="w-4 border-t-2 border-dashed border-text/40" />
                <span>Commission</span>
            </div>
            <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[var(--chart-4)]" />
                <span>Gross Revenue</span>
            </div>
        </div>
    </div>
)

const RecentSalesSection = ({ sales }: { sales: Sale[] }) => (
    <div className="w-full min-w-0 rounded-xl bg-pale p-5 sm:p-6 flex flex-col justify-between gap-4">
        <div className="flex items-center justify-between">
            <div>
                <h4 className="text-lg font-semibold">Recent Sales</h4>
                <p className="text-xs text-text/40">Latest vouchers sold on this router</p>
            </div>
            {sales.length > 4 && (
                <span className="flex items-center gap-1 text-xs text-text/40">
                    <span>Scroll for more</span>
                    <CaretDownIcon size={12} />
                </span>
            )}
        </div>

        {/* Sales Items */}
        <div className={`flex flex-col overflow-y-auto max-h-80 pr-1 ${sales.length > 4 ? "fade-bottom pb-6" : ""}`}>
            <List
                items={sales}
                emptyTitle="No sales yet"
                emptyCaption="Sales on this router in the selected period will show up here."
                className="flex flex-col gap-1"
                render={(sale) => {
                    const raw = sale?.package?.price as unknown as { value?: number } | number | undefined
                    const amount = Number(typeof raw === "object" ? raw?.value : raw)
                    const when = sale.soldAt ? new Date(sale.soldAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : ""
                    const rest = [sale.payerName || sale.payer, when].filter(Boolean).join(" · ")
                    return (
                        <div key={sale.ID} className="flex items-center gap-3 p-2 rounded-xl hover:bg-paper/60 transition-colors">
                            <div className="w-9 h-9 shrink-0 rounded-lg bg-paper flex items-center justify-center text-text/70">
                                {sale.isVoucher ? <ReceiptIcon size={18} /> : <UserIcon size={18} />}
                            </div>
                            <div className="min-w-0 flex-1">
                                <div className="flex items-baseline justify-between gap-3">
                                    <p className="text-sm font-semibold truncate">{sale.package?.name || "Voucher sale"}</p>
                                    <span className="shrink-0 whitespace-nowrap text-sm font-semibold tabular-nums">{Number.isFinite(amount) ? formatUGX(amount) : "—"}</span>
                                </div>
                                <p className="text-xs text-text/40 truncate">
                                    {sale.username && <span className="font-mono text-text/60">{sale.username}</span>}
                                    {sale.username && rest ? " · " : ""}
                                    {rest}
                                </p>
                            </div>
                        </div>
                    )
                }}
            />
        </div>

        {sales.length > 0 && (
            <p className="text-center text-xs text-text/40">Showing {sales.length} most recent sale{sales.length === 1 ? "" : "s"}</p>
        )}
    </div>
)

const greeting = () => {
    const h = new Date().getHours()
    return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"
}

/* -------------------------------------------------------------------------- */
/*                               Main Dashboard                               */

/* -------------------------------------------------------------------------- */

/** Local date `offset` days from today as YYYY-MM-DD. */
const isoDay = (offset: number) => {
    const d = new Date()
    d.setDate(d.getDate() + offset)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

const Dashboard = () => {
    // One range for everything on the page (cards, chart, recent sales):
    // the last 7 days unless the admin picks another.
    const [startDate, setStartDate] = useState(() => isoDay(-6))
    const [endDate, setEndDate] = useState(() => isoDay(0))
    const [channel, setChannel] = useState("all")
    // While picking, only the first day may be set: treat it as one day.
    const rangeEnd = endDate || startDate

    const user = useAuthStore(st => st.user)
    const activeRouterId = useRouterStore(st => st.activeRouterId)
    const routerName = useRouters().data?.routers.find(r => r.id === activeRouterId)?.name

    const { data, isLoading, refetch } = useDashboard({
        start: startDate ? `${startDate}T00:00:00Z` : undefined,
        end: rangeEnd ? `${rangeEnd}T23:59:59Z` : undefined,
        channel: channel === "all" ? undefined : channel,
    })
    const [searchParams] = useSearchParams()
    useEffect(() => {
        if (searchParams.get("payment") === "success") {
            refetch()
            window.history.replaceState({}, "", window.location.pathname)
        }
    }, [searchParams, refetch])
    const stats = useMemo(() => [
        {
            label: "Net sales",
            to: "/admin/sales",
            title: `${formatUGX(Number(data?.sales.mm.value) + Number(data?.sales.v.value))}`,
            caption: `| MM: ${formatUGX(Number(data?.sales.mm.value))} | Vouchers: ${formatUGX(Number(data?.sales.v.value))}`,
            icon: <TrendUpIcon weight="bold" />,
        },
        {
            label: "Voucher sales",
            to: "/admin/vouchers",
            title: formatUGX(Number(data?.sales.v.value)),
            caption: "printed vouchers sold in this period",
            icon: <MoneyWavyIcon weight="fill" />,
        },
        {
            label: "Balance",
            to: "/admin/transactions",
            title: formatUGX(Number(data?.balance.value)),
            caption: "net balance on account.",
            icon: <CurrencyDollarIcon weight="bold" />,
        },
        {
            label: "System insights",
            to: "/admin/router",
            title: "",
            caption: (
                <div className="flex items-center justify-between gap-2 pt-2 text-xs">
                    <div className="flex flex-col items-center bg-paper p-2 rounded-xl flex-1">
                        <span className="text-text/50">Active</span>
                        <span className="font-semibold text-sm">{data?.systemInsight?.active}</span>
                    </div>
                    <div className="flex flex-col items-center bg-paper p-2 rounded-xl flex-1">
                        <span className="text-text/50">CPU</span>
                        <span className="font-semibold text-sm">{data?.systemInsight?.cpu}</span>
                    </div>
                    <div className="flex flex-col items-center bg-paper p-2 rounded-xl flex-1">
                        <span className="text-text/50">Data Usage</span>
                        <span className="font-semibold text-sm">{data?.systemInsight?.dataUsage}</span>
                    </div>
                </div>
            ),
            icon: (
                <div className="flex items-center gap-1">
                    <div className="p-[3px] rounded-lg bg-primary/15">
                        <CircleIcon className="text-primary" weight="fill" size={12} />
                    </div>
                </div>
            ),
        },
    ], [data])

    if (isLoading && !data) {
        return (
            <div className="flex flex-col gap-6">
                <Skeleton className="h-8 w-48" />
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24" />)}
                </div>
                <Skeleton className="h-64" />
            </div>
        )
    }

    return (
        <div className="flex flex-col gap-5">
            {/* Page header */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div className="min-w-0">
                    <h3 className="text-xl font-semibold tracking-tight">
                        {greeting()}{user?.name ? `, ${user.name.split(" ")[0]}` : ""}
                    </h3>
                    <p className="text-sm text-text/45 truncate">
                        {routerName ? `${routerName} · ` : ""}how the business is performing
                    </p>
                </div>
                <DatePicker onSubmit={() => refetch()} start={startDate} end={endDate} setStart={setStartDate} setEnd={setEndDate} />
            </div>

            {/* Top Stat Cards */}
            <List className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3" items={stats} render={(item, index) => <StatCard {...item} key={index} />} />

            {/* Main Content Analytics Row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <OverviewSection data={data?.overviewData || []} startDate={startDate} endDate={endDate} channel={channel} setChannel={setChannel} />
                <RecentSalesSection sales={data?.recentSales || []} />
            </div>
        </div>
    )
}

export default Dashboard