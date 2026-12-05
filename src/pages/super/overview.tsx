import { useQuery } from "@tanstack/react-query"
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { LifebuoyIcon, BuildingsIcon, CoinsIcon, HandCoinsIcon, MoneyWavyIcon, NetworkIcon, WalletIcon } from "@phosphor-icons/react"
import StatCard from "../../components/StatCard"
import Skeleton from "../../components/Skeleton"
import { formatUGX } from "../../components/core"
import { platformApi, platformKeys } from "../../api/platform"

const tooltip = {
    contentStyle: { background: "transparent", border: "none", padding: 0 },
    wrapperClassName: "!bg-overlay !text-text !rounded-lg !text-xs !px-3 !py-2 !shadow-md",
}

const compact = (v: number) => (v >= 1_000_000 ? `${(v / 1_000_000).toFixed(1)}M` : v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))

const Overview = () => {
    const { data, isLoading } = useQuery({ queryKey: platformKeys.overview, queryFn: platformApi.overview })


    return (
        <div className="flex flex-col gap-6">
            <div>
                <h3 className="text-xl font-semibold">Platform overview</h3>
                <p className="text-sm text-text/40">Every tenant, router and payout on the platform</p>
            </div>

            {isLoading || !data ? (
                <div className="flex flex-wrap gap-3">{[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-28 flex-1 min-w-[180px]" />)}</div>
            ) : (
                <>
                    <div className="flex flex-wrap gap-3">
                        <StatCard icon={<CoinsIcon size={18} weight="fill" />} to="/super/tenants" label="Gross sales" title={formatUGX(data.grossSales)} caption="All tenants, all time" />
                        <StatCard icon={<HandCoinsIcon size={18} weight="fill" />} to="/super/tenants" label="Commission earned" title={formatUGX(data.commission)} caption="Platform share of sales" />
                        <StatCard icon={<MoneyWavyIcon size={18} weight="fill" />} to="/super/payouts" label="Payout fees" title={formatUGX(data.payoutFees)} caption={`${formatUGX(data.payoutVolume)} paid out`} />
                        <StatCard icon={<WalletIcon size={18} weight="fill" />} to="/super/tenants" label="Tenant wallets" title={formatUGX(data.walletBalances)} caption="Held on behalf of tenants" />
                    </div>
                    <div className="flex flex-wrap gap-3">
                        <StatCard icon={<BuildingsIcon size={18} weight="fill" />} to="/super/tenants" label="Tenants" title={String(data.tenants)} caption={`${data.activeTenants} active`} />
                        <StatCard icon={<NetworkIcon size={18} weight="fill" />} to="/super/routers" label="Routers" title={String(data.routers)} caption={`${data.onlineRouters} online now`} />
                        <StatCard
                            icon={<MoneyWavyIcon size={18} weight="fill" />}
                            to="/super/payouts" label="Payouts awaiting approval"
                            title={String(data.pendingPayouts)}
                            caption={data.pendingPayouts > 0 ? "Review the queue" : "Queue is clear"}
                        />
                        <StatCard
                            icon={<LifebuoyIcon size={18} weight="fill" />}
                            to="/super/support"
                            label="Open support requests"
                            title={String(data.openSupport ?? 0)}
                            caption={data.openSupport ? "Waiting for a reply" : "All caught up"}
                        />
                    </div>

                    <div className="rounded-lg p-4 text-text bg-text/[0.04]">
                        <p className="text-sm font-medium mb-3">Sales and commission, last 30 days</p>
                        <ResponsiveContainer width="100%" height={260}>
                            <AreaChart data={data.series}>
                                <defs>
                                    <linearGradient id="grossFill" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="var(--color-primary)" stopOpacity={0.25} />
                                        <stop offset="95%" stopColor="var(--color-primary)" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <XAxis dataKey="date" tick={{ fontSize: 11, fill: "currentColor" }} axisLine={{ stroke: "currentColor", strokeOpacity: 0.2 }} tickLine={false} minTickGap={24} />
                                <YAxis tick={{ fontSize: 11, fill: "currentColor" }} axisLine={{ stroke: "currentColor", strokeOpacity: 0.2 }} tickLine={false} tickFormatter={compact} width={48} />
                                <Tooltip cursor={false} {...tooltip} formatter={(v, n) => [formatUGX(Number(v)), n === "gross" ? "Gross sales" : "Commission"]} />
                                <Area type="monotone" dataKey="gross" stroke="var(--color-primary)" strokeWidth={2} fill="url(#grossFill)" />
                                <Area type="monotone" dataKey="commission" stroke="var(--chart-4)" strokeWidth={2} fill="none" />
                            </AreaChart>
                        </ResponsiveContainer>
                        <div className="flex justify-center gap-6 pt-2 text-xs text-text/70">
                            <span className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-sm bg-primary" />Gross sales</span>
                            <span className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-sm bg-[var(--chart-4)]" />Commission</span>
                        </div>
                    </div>
                </>
            )}
        </div>
    )
}

export default Overview
