import { useQuery } from "@tanstack/react-query"
import { ArrowsClockwiseIcon, CloudArrowDownIcon, CloudArrowUpIcon, PulseIcon, TicketIcon, UsersIcon } from "@phosphor-icons/react"
import { useEffect, useState } from "react"
import { Area, AreaChart, Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import StatCard from "../../components/StatCard"
import Skeleton, { SkeletonChart } from "../../components/Skeleton"
import { routerApi, unwrap } from "../../api/routers"
import { useRouterStore } from "../../store/router"
import { formatBytes } from "../../utils/format"
import { notifyError } from "../../utils/notify"

const RANGES = [
    { hours: 6, label: "6h" },
    { hours: 12, label: "12h" },
    { hours: 24, label: "24h" },
] as const

const tooltip = {
    contentStyle: { background: "transparent", border: "none", padding: 0 },
    wrapperClassName: "!bg-overlay !border-0 !ring-1 !ring-text/10 !text-text !rounded-lg !text-xs !px-3 !py-2 !shadow-md",
}

/**
 * Usage analytics for the router selected in the header: hourly hotspot
 * traffic and users from the backend's 30-second telemetry, first logins
 * per package, and the live session table (top data users first).
 */
export default function UsageAnalytics() {
    const routerId = useRouterStore(s => s.activeRouterId)
    const [hours, setHours] = useState<number>(24)
    const q = useQuery({
        queryKey: ["router", "analytics", routerId, hours],
        queryFn: () => unwrap(routerApi.analytics(hours)),
        // Live sessions change constantly; refresh once a minute, and only
        // while the router is online and this page is open.
        refetchInterval: query => (query.state.data?.online ? 60_000 : false),
    })
    const a = q.data
    // Session read failures are reported as a toast, not inline.
    useEffect(() => {
        if (a?.sessionsError) notifyError(`Couldn't read live sessions: ${a.sessionsError}`)
    }, [a?.sessionsError])

    const series = (a?.series ?? []).map(b => ({ ...b, label: b.time.slice(-5) }))
    const hasSamples = series.some(b => b.sampleCount > 0)

    return (
        <div className="flex flex-col gap-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                    <h3 className="text-xl font-semibold">Usage analytics</h3>
                    <p className="text-sm text-text/40 truncate">
                        {a?.routerName ? `${a.routerName} · ` : ""}hotspot traffic, users and sessions
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <div className="flex rounded-lg bg-pale p-1">
                        {RANGES.map(r => (
                            <button
                                key={r.hours}
                                onClick={() => setHours(r.hours)}
                                className={`px-3 py-1.5 rounded-lg text-sm ${hours === r.hours ? "bg-paper shadow-sm" : "text-text/60"}`}
                            >
                                {r.label}
                            </button>
                        ))}
                    </div>
                    <button onClick={() => q.refetch()} aria-label="Refresh" className="h-9 w-9 flex items-center justify-center rounded-lg bg-text/[0.04]">
                        <ArrowsClockwiseIcon size={16} className={q.isFetching ? "animate-spin" : ""} />
                    </button>
                </div>
            </div>


            {a && !a.online && (
                <div className="rounded-lg bg-pale/50 p-4 text-sm text-text/70">
                    {a.connected
                        ? "The backend can't reach this router right now, so live sessions are unavailable."
                        : "This router isn't connected yet, so there are no live sessions."}{" "}
                    History below covers any time it was online.
                </div>
            )}

            {q.isLoading ? (
                <div className="flex flex-wrap gap-3">{[0, 1, 2, 3, 4].map(i => <Skeleton key={i} className="h-28 flex-1 min-w-[160px]" />)}</div>
            ) : (
                <div className="flex flex-wrap gap-3">
                    <StatCard icon={<CloudArrowDownIcon size={18} weight="fill" />} to="/admin/router" label="Downloaded" title={formatBytes(a?.totalDownload ?? 0)} caption={`By hotspot users, last ${hours}h`} />
                    <StatCard icon={<CloudArrowUpIcon size={18} weight="fill" />} to="/admin/router" label="Uploaded" title={formatBytes(a?.totalUpload ?? 0)} caption={`By hotspot users, last ${hours}h`} />
                    <StatCard icon={<UsersIcon size={18} weight="fill" />} to="/admin/router" label="Peak users" title={String(a?.peakUsers ?? 0)} caption="Most online at once" />
                    <StatCard icon={<TicketIcon size={18} weight="fill" />} to="/admin/support" label="New logins" title={String(a?.firstLogins ?? 0)} caption="Vouchers used for the first time" />
                    <StatCard icon={<PulseIcon size={18} weight="fill" />} to="/admin/router" label="Avg CPU" title={`${Math.round(a?.avgCpu ?? 0)}%`} caption="Router load" />
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-xl p-4 bg-pale">
                    <p className="text-sm font-medium mb-3">Data per hour</p>
                    {q.isLoading ? <SkeletonChart height={240} /> : hasSamples ? (
                        <ResponsiveContainer width="100%" height={240}>
                            <BarChart data={series} barCategoryGap="15%">
                                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "currentColor" }} axisLine={{ stroke: "currentColor", strokeOpacity: 0.2 }} tickLine={false} minTickGap={16} />
                                <YAxis tick={{ fontSize: 11, fill: "currentColor" }} axisLine={{ stroke: "currentColor", strokeOpacity: 0.2 }} tickLine={false} tickFormatter={v => formatBytes(v)} width={72} />
                                <Tooltip cursor={false} {...tooltip} labelFormatter={(_, p) => p?.[0]?.payload?.time ?? ""} formatter={(v, n) => [formatBytes(Number(v)), String(n)]} />
                                <Bar dataKey="download" stackId="t" fill="var(--chart-4)" maxBarSize={40} name="Download" />
                                <Bar dataKey="upload" stackId="t" fill="var(--chart-3)" maxBarSize={40} name="Upload" radius={[3, 3, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    ) : (
                        <p className="h-60 flex items-center justify-center text-sm text-text/40 text-center px-6">
                            No telemetry in this window yet. The backend samples connected routers every 30 seconds.
                        </p>
                    )}
                    <div className="flex justify-center gap-6 pt-2 text-xs text-text/70">
                        <span className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-sm bg-[var(--chart-4)]" />Download</span>
                        <span className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-sm bg-[var(--chart-3)]" />Upload</span>
                    </div>
                </div>

                <div className="rounded-xl p-4 bg-pale">
                    <p className="text-sm font-medium mb-3">Peak users per hour</p>
                    {q.isLoading ? <SkeletonChart height={240} /> : hasSamples ? (
                        <ResponsiveContainer width="100%" height={240}>
                            <AreaChart data={series}>
                                <defs>
                                    <linearGradient id="peakUsers" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="var(--chart-5)" stopOpacity={0.3} />
                                        <stop offset="95%" stopColor="var(--chart-5)" stopOpacity={0.02} />
                                    </linearGradient>
                                </defs>
                                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "currentColor" }} axisLine={{ stroke: "currentColor", strokeOpacity: 0.2 }} tickLine={false} minTickGap={16} />
                                <YAxis tick={{ fontSize: 11, fill: "currentColor" }} axisLine={{ stroke: "currentColor", strokeOpacity: 0.2 }} tickLine={false} allowDecimals={false} width={32} />
                                <Tooltip cursor={false} {...tooltip} labelFormatter={(_, p) => p?.[0]?.payload?.time ?? ""} formatter={v => [Number(v), "Peak users"]} />
                                <Area type="monotone" dataKey="peakUsers" stroke="var(--chart-5)" strokeWidth={2} fill="url(#peakUsers)" />
                            </AreaChart>
                        </ResponsiveContainer>
                    ) : (
                        <p className="h-60 flex items-center justify-center text-sm text-text/40">No telemetry in this window yet.</p>
                    )}
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="rounded-lg p-4 bg-text/[0.04]">
                    <p className="text-sm font-medium mb-3">New logins by package</p>
                    {a?.packages.length ? (
                        <ul className="flex flex-col gap-3">
                            {a.packages.map(p => {
                                const pct = Math.round((p.logins / Math.max(1, a.firstLogins)) * 100)
                                return (
                                    <li key={p.package}>
                                        <div className="flex justify-between text-sm mb-1">
                                            <span className="truncate">{p.package}</span>
                                            <span className="text-text/60">{p.logins}</span>
                                        </div>
                                        <div className="h-2 rounded-lg bg-pale overflow-hidden">
                                            <div className="h-full bg-primary rounded-lg" style={{ width: `${pct}%` }} />
                                        </div>
                                    </li>
                                )
                            })}
                        </ul>
                    ) : (
                        <p className="py-8 text-center text-sm text-text/40">No vouchers used for the first time in this window.</p>
                    )}
                </div>

                <div className="rounded-lg lg:col-span-2 bg-text/[0.04]">
                    <div className="flex items-center justify-between px-4 py-3">
                        <p className="text-sm font-medium">Live sessions · top data users</p>
                        <span className="text-xs text-text/40">{a?.online ? `${a.sessions.length} online` : "unavailable"}</span>
                    </div>
                    {a?.sessions.length ? (<>
                        <ul className="md:hidden divide-y divide-text/5">
                            {a.sessions.map(s => (
                                <li key={`${s.user}-${s.macAddress}`} className="px-4 py-3 flex flex-col gap-1">
                                    <div className="flex items-center justify-between gap-3">
                                        <span className="font-mono font-medium truncate">{s.user}</span>
                                        <span className="text-xs text-text/50 whitespace-nowrap">{s.uptime}</span>
                                    </div>
                                    <p className="text-xs text-text/50 truncate">{s.package || "—"} · {s.address}</p>
                                    <p className="text-xs">
                                        <span className="text-[var(--chart-4)]">↓ {formatBytes(s.download)}</span>
                                        <span className="ml-3 text-[var(--chart-3)]">↑ {formatBytes(s.upload)}</span>
                                    </p>
                                </li>
                            ))}
                        </ul>
                        <div className="hidden md:block overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="text-left text-xs text-text/40">
                                    <tr>
                                        <th className="px-4 py-2 font-medium">Voucher / user</th>
                                        <th className="px-4 py-2 font-medium">Package</th>
                                        <th className="px-4 py-2 font-medium">IP · MAC</th>
                                        <th className="px-4 py-2 font-medium">Online for</th>
                                        <th className="px-4 py-2 font-medium text-right">Down</th>
                                        <th className="px-4 py-2 font-medium text-right">Up</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {a.sessions.map(s => (
                                        <tr key={`${s.user}-${s.macAddress}`} className="transition-colors hover:bg-text/[0.04]">
                                            <td className="px-4 py-2.5 font-mono">{s.user}</td>
                                            <td className="px-4 py-2.5">{s.package || "—"}</td>
                                            <td className="px-4 py-2.5 text-text/60 whitespace-nowrap">{s.address} · {s.macAddress}</td>
                                            <td className="px-4 py-2.5 whitespace-nowrap">{s.uptime}</td>
                                            <td className="px-4 py-2.5 text-right whitespace-nowrap">{formatBytes(s.download)}</td>
                                            <td className="px-4 py-2.5 text-right whitespace-nowrap">{formatBytes(s.upload)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </>) : (
                        !a?.sessionsError && a?.online && <p className="py-10 text-center text-sm text-text/40">Nobody is logged into the hotspot right now.</p>
                    )}
                </div>
            </div>
        </div>
    )
}
