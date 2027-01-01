import {
    ResponsiveContainer,
    ComposedChart,
    Bar,
    Line,
    XAxis,
    YAxis,
    Tooltip,
} from "recharts"
import type { OverviewDataPoint } from "../api/dashboard"
import { getCurrency } from "../utils/currency"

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
                            Platform commission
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

/** The dashboard's sales chart, apart so the figures show before the chart library arrives. */
const OverviewChart = ({ data }: { data: OverviewDataPoint[] }) => (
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
)

export default OverviewChart
