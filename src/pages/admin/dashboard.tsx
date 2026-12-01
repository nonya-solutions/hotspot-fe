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
    Tooltip,
} from "recharts"
import useDashboard from "../../hooks/dashboard"
import { formatUGX } from "../../components/core"
import { Sale } from "./sales"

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
            <div className="rounded-xl bg-pale border border-text/10 p-3 text-xs flex flex-col gap-2 text-text shadow-xl max-w-[min(90vw,320px)] break-words">
                <p className="font-semibold text-text/80">{label}</p>
                <div className="flex flex-col gap-1.5 pt-1 border-t border-text/10">
                    <div className="flex items-center justify-between gap-4">
                        <span className="flex items-center gap-1.5 text-text/60">
                            <span className="w-2 h-2 rounded-xs bg-[#10B981]" />
                            Agent Commission
                        </span>
                        <span className="font-mono font-medium">UGX {data.commission.toLocaleString()}</span>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                        <span className="flex items-center gap-1.5 text-text/60">
                            <span className="w-2 h-2 rounded-xs bg-primary" />
                            Net Proceeds
                        </span>
                        <span className="font-mono font-medium">UGX {data.proceeds.toLocaleString()}</span>
                    </div>
                </div>
                <div className="flex items-center justify-between gap-4 pt-2 border-t border-text/10 font-medium">
                    <span>Total (Gross)</span>
                    <span className="font-mono">UGX {data.gross.toLocaleString()}</span>
                </div>
            </div>
        )
    }
    return null
}

/* -------------------------------------------------------------------------- */
/*                           Sub-Component Sections                           */
/* -------------------------------------------------------------------------- */

const OverviewSection = ({ startDate, endDate, data, channel, setChannel }: { startDate: string; endDate: string, data: OverviewDataPoint[], channel: string, setChannel: (v: string) => void }) => (
    <div className="flex-1 rounded-xl border border-text/10 bg-pale/30 p-5 flex flex-col justify-between gap-4">
        <div className="flex items-center justify-between">
            <div>
                <h4 className="text-lg font-semibold">Overview</h4>
                <p className="text-xs text-text/40">{startDate && endDate ? `${startDate} – ${endDate}` : "Last 7 days"}</p>
            </div>
            <div className="flex items-center gap-2">
                <select value={channel} onChange={(e) => setChannel(e.target.value)} className="px-3 py-1.5 rounded-lg border border-text/10 text-xs text-text/70 bg-pale">
                    <option value="all">All channels</option>
                    <option value="voucher">Vouchers</option>
                    <option value="mobile">Mobile money</option>
                </select>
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
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: "currentColor" }} axisLine={false} tickLine={false} />
                    <Tooltip content={<CustomTooltip />} cursor={false} />
                    <Bar dataKey="proceeds" fill="#10B981" radius={[3, 3, 0, 0]} />
                    <Line type="monotone" dataKey="commission" stroke="currentColor" strokeOpacity={0.4} strokeWidth={2} strokeDasharray="4 4" dot={false} />
                    <Line type="monotone" dataKey="gross" stroke="#A855F7" strokeWidth={2} dot={{ r: 3, fill: "#A855F7" }} />
                </ComposedChart>
            </ResponsiveContainer>
        </div>

        {/* Legend */}
        <div className="flex items-center justify-center gap-6 pt-2 text-xs text-text/60 border-t border-text/5">
            <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#10B981]" />
                <span>Proceeds</span>
            </div>
            <div className="flex items-center gap-2">
                <span className="w-4 border-t-2 border-dashed border-text/40" />
                <span>Commission</span>
            </div>
            <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#A855F7]" />
                <span>Gross Revenue</span>
            </div>
        </div>
    </div>
)

const RecentSalesSection = ({ sales }: { sales: Sale[] }) => (
    <div className="w-full lg:w-[460px] rounded-xl border border-text/10 bg-pale/30 p-5 flex flex-col justify-between gap-4">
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
        <div className="flex flex-col gap-3 overflow-y-auto max-h-72 pr-1">
            {sales.length === 0 && (
                <p className="py-10 text-center text-sm text-text/40">No sales in this period yet.</p>
            )}
            <List
                items={sales}
                className="flex flex-col gap-3"
                render={(sale) => (
                    <div key={sale.ID} className="flex items-center justify-between p-2 rounded-lg hover:bg-pale/50 transition-colors">
                        <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-full bg-pale flex items-center justify-center border border-text/10 text-text/70">
                                {sale.isVoucher ? <ReceiptIcon size={18} /> : <UserIcon size={18} />}
                            </div>
                            <div className="min-w-0">
                                <p className="text-sm font-semibold truncate">{sale.package?.name ?? "Unknown package"}</p>
                                <p className="text-xs text-text/40 truncate">
                                    {[sale.payerName || sale.payer, sale.soldAt ? new Date(sale.soldAt).toLocaleString() : ""].filter(Boolean).join(" · ") || sale.username}
                                </p>
                            </div>
                        </div>
                        <span className="text-sm font-semibold text-text">{formatUGX(Number(sale?.package?.price?.value ?? sale?.package?.price))}</span>
                    </div>
                )}
            />
        </div>

        <p className="text-center text-xs text-text/30 pt-2 border-t border-text/5">Showing {sales.length} most recent sale{sales.length === 1 ? "" : "s"}</p>
    </div>
)

/* -------------------------------------------------------------------------- */
/*                               Main Dashboard                               */
/* -------------------------------------------------------------------------- */

const Dashboard = () => {
    const [startDate, setStartDate] = useState("")
    const [endDate, setEndDate] = useState("")
    const [channel, setChannel] = useState("all")

    const { data, isLoading, refetch } = useDashboard({
        start: startDate ? `${startDate}T00:00:00Z` : undefined,
        end: endDate ? `${endDate}T23:59:59Z` : undefined,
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
            title: `${formatUGX(Number(data?.sales.mm.value) + Number(data?.sales.v.value))}`,
            caption: `| MM: ${formatUGX(Number(data?.sales.mm.value))} | Vouchers: ${formatUGX(Number(data?.sales.v.value))}`,
            icon: <TrendUpIcon weight="bold" />,
        },
        {
            label: "Voucher sales",
            title: formatUGX(Number(data?.sales.v.value)),
            caption: "total sales from physical vouchers",
            icon: <MoneyWavyIcon weight="fill" />,
        },
        {
            label: "Balance",
            title: formatUGX(Number(data?.balance.value)),
            caption: "net balance on account.",
            icon: <CurrencyDollarIcon weight="bold" />,
        },
        {
            label: "System insights",
            title: "",
            caption: (
                <div className="flex items-center justify-between gap-2 pt-2 text-xs">
                    <div className="flex flex-col items-center bg-pale p-2 rounded-lg flex-1">
                        <span className="text-text/50">Active</span>
                        <span className="font-semibold text-sm">{data?.systemInsight?.active}</span>
                    </div>
                    <div className="flex flex-col items-center bg-pale p-2 rounded-lg flex-1">
                        <span className="text-text/50">CPU</span>
                        <span className="font-semibold text-sm">{data?.systemInsight?.cpu}</span>
                    </div>
                    <div className="flex flex-col items-center bg-pale p-2 rounded-lg flex-1">
                        <span className="text-text/50">Data Usage</span>
                        <span className="font-semibold text-sm">{data?.systemInsight?.dataUsage}</span>
                    </div>
                </div>
            ),
            icon: (
                <div className="flex items-center gap-1">
                    <div className="p-[1px] rounded-full border border-primary">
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
        <div className="flex flex-col gap-6">
            {/* Page Header */}
            <div className="flex items-start justify-between">
                <div>
                    <h3 className="text-xl font-semibold">Dashboard</h3>
                    <p className="text-sm text-text/40">browse reports on how the business is performing</p>
                </div>

                <div className="flex flex-col gap-1 items-end">
                    <p className="text-xs text-text/50">select the time range for the analytics</p>
                    <DatePicker onSubmit={() => refetch()} start={startDate} end={endDate} setStart={setStartDate} setEnd={setEndDate} />
                </div>
            </div>

            {/* Top Stat Cards */}
            <List className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" items={stats} render={(item, index) => <StatCard {...item} key={index} />} />

            {/* Main Content Analytics Row */}
            <div className="flex flex-col lg:flex-row gap-4">
                <OverviewSection data={data?.overviewData || []} startDate={startDate} endDate={endDate} channel={channel} setChannel={setChannel} />
                <RecentSalesSection sales={data?.recentSales || []} />
            </div>
        </div>
    )
}

export default Dashboard