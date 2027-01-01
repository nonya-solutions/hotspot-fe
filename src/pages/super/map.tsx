import { useEffect, useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Circle, Marker, Popup, useMap } from "react-leaflet"
import L from "leaflet"
import { MapPinPlusIcon, MagnifyingGlassIcon } from "@phosphor-icons/react"
import BaseMap, { dotIcon, roughIcon } from "../../components/map/base"
import { platformApi, platformKeys, type MapRouter } from "../../api/platform"
import { SkeletonRows } from "../../components/PageSkeletons"

type Filter = "all" | "online" | "offline"

const money = (m: Record<string, number> | null) => {
    const parts = Object.entries(m ?? {}).filter(([, v]) => v > 0)
    return parts.length ? parts.map(([c, v]) => `${c} ${v.toLocaleString()}`).join(" · ") : "—"
}

const ago = (iso: string) => {
    if (!iso) return "Never"
    const s = (Date.now() - new Date(iso).getTime()) / 1000
    if (s < 90) return "Just now"
    if (s < 3600) return `${Math.round(s / 60)} min ago`
    if (s < 86400) return `${Math.round(s / 3600)} h ago`
    return `${Math.round(s / 86400)} d ago`
}

const statusOf = (r: MapRouter) =>
    !r.isActive ? { label: "Inactive", color: "#9ca3af" }
        : r.online ? { label: "Online", color: "var(--color-primary)" }
            : { label: "Offline", color: "#f59e0b" }

const whereOf = (r: MapRouter) =>
    r.locationExact
        ? r.locationSource === "gps" ? `Exact, within ${Math.ceil(r.locationAccuracy ?? 0)} m` : "Exact, placed by hand"
        : r.locationSource === "gps" ? `Rough, within ${Math.ceil(r.locationAccuracy ?? 0)} m` : "Rough, from the area's name"

/** Busier sites get bigger pins (users online now). */
const pinSize = (r: MapRouter) => (r.online ? Math.min(30, 16 + Math.round(Math.sqrt(r.activeUsers) * 2.5)) : 16)

/** Frames every pin once the data arrives (and when the filter changes). */
const FitTo = ({ points, signal }: { points: [number, number][]; signal: string }) => {
    const map = useMap()
    useEffect(() => {
        if (points.length === 1) map.setView(points[0], 14)
        else if (points.length > 1) map.fitBounds(L.latLngBounds(points), { padding: [40, 40], maxZoom: 15 })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [signal, map])
    return null
}

const FocusOn = ({ target }: { target: MapRouter | null }) => {
    const map = useMap()
    useEffect(() => {
        if (target?.latitude != null && target.longitude != null) map.flyTo([target.latitude, target.longitude], 16, { duration: 0.6 })
    }, [target, map])
    return null
}

const Stat = ({ label, value, hint }: { label: string; value: string; hint?: string }) => (
    <div className="rounded-xl bg-pale p-4 flex flex-col gap-1 min-w-0">
        <span className="text-xs text-text/50">{label}</span>
        <span className="text-xl font-semibold tabular-nums truncate">{value}</span>
        {hint && <span className="text-xs text-text/40 truncate">{hint}</span>}
    </div>
)

/** Every router on the platform on one map, with live status and sales. */
const RouterMapPage = () => {
    const { data, isLoading } = useQuery({ queryKey: platformKeys.routerMap, queryFn: platformApi.routerMap, refetchInterval: 60_000 })
    const [filter, setFilter] = useState<Filter>("all")
    const [search, setSearch] = useState("")
    const [focus, setFocus] = useState<MapRouter | null>(null)

    const all = data ?? []
    const placed = all.filter(r => r.latitude != null && r.longitude != null)
    const exact = placed.filter(r => r.locationExact)
    // Not on the map at all first, then the ones only roughly placed.
    const inexact = all.filter(r => !r.locationExact).sort((a, b) => Number(a.latitude != null) - Number(b.latitude != null))

    const shown = useMemo(() => {
        const t = search.trim().toLowerCase()
        return placed.filter(r =>
            (filter === "all" || (filter === "online" ? r.online : !r.online)) &&
            (!t || [r.name, r.tenantName, r.location].some(v => v?.toLowerCase().includes(t))),
        )
    }, [placed, filter, search])

    const online = all.filter(r => r.online)
    const usersNow = online.reduce((n, r) => n + r.activeUsers, 0)
    const sales = all.reduce((n, r) => n + r.sales30d, 0)
    const revenue: Record<string, number> = {}
    all.forEach(r => Object.entries(r.revenue30d ?? {}).forEach(([c, v]) => { revenue[c] = (revenue[c] ?? 0) + v }))
    const tenants = new Set(placed.map(r => r.tenantId)).size

    const points = shown.map(r => [r.latitude!, r.longitude!] as [number, number])

    return (
        <div className="flex flex-col gap-5">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h3 className="text-xl font-semibold">Router map</h3>
                    <p className="text-sm text-text/50">Where every hotspot is, and how it's doing right now.</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                    <div role="radiogroup" aria-label="Show" className="flex rounded-lg bg-pale p-1">
                        {(["all", "online", "offline"] as Filter[]).map(f => (
                            <button
                                key={f}
                                type="button"
                                role="radio"
                                aria-checked={filter === f}
                                onClick={() => setFilter(f)}
                                className={`h-8 px-3 rounded-md text-sm capitalize transition-colors ${filter === f ? "bg-paper text-text shadow-sm" : "text-text/60 hover:text-text"}`}
                            >
                                {f}
                            </button>
                        ))}
                    </div>
                    <div className="bg-field rounded-lg h-10 flex items-center flex-1 sm:w-60 px-3 gap-2 focus-within:ring-2 focus-within:ring-primary/30">
                        <MagnifyingGlassIcon size={16} className="text-text/40" />
                        <input className="bg-transparent outline-none w-full text-sm" placeholder="Router, tenant or area" value={search} onChange={e => setSearch(e.target.value)} />
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <Stat label="On the map" value={data ? `${placed.length} / ${all.length}` : "—"} hint={data ? `${exact.length} exact · ${tenants} tenant${tenants === 1 ? "" : "s"}` : undefined} />
                <Stat label="Online now" value={data ? String(online.length) : "—"} hint={data ? `${all.length - online.length} offline` : undefined} />
                <Stat label="Users online" value={data ? usersNow.toLocaleString() : "—"} hint="Across all routers" />
                <Stat label="Sales, 30 days" value={data ? sales.toLocaleString() : "—"} hint={data ? money(revenue) : undefined} />
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-[1fr_300px] gap-4">
                <div className="relative h-[60vh] min-h-[360px] rounded-xl overflow-hidden bg-pale">
                    <BaseMap zoom={7} className="h-full w-full">
                        <FitTo points={points} signal={`${data ? 1 : 0}|${filter}|${search}`} />
                        <FocusOn target={focus} />
                        {shown.filter(r => r.locationSource === "gps" && r.locationAccuracy).map(r => (
                            <Circle
                                key={`around-${r.id}`}
                                center={[r.latitude!, r.longitude!]}
                                radius={r.locationAccuracy!}
                                interactive={false}
                                pathOptions={{ color: statusOf(r).color, weight: 1, fillOpacity: 0.1 }}
                            />
                        ))}
                        {shown.map(r => {
                            const st = statusOf(r)
                            return (
                                <Marker key={r.id} position={[r.latitude!, r.longitude!]} icon={r.locationExact ? dotIcon(st.color, pinSize(r)) : roughIcon(st.color, pinSize(r))}>
                                    <Popup>
                                        <div className="flex flex-col gap-2 min-w-52">
                                            <div>
                                                <p className="font-semibold text-sm leading-tight">{r.name}</p>
                                                <p className="text-xs opacity-60">{r.tenantName || `Tenant #${r.tenantId}`}{r.location && ` · ${r.location}`}</p>
                                            </div>
                                            <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                                                <dt className="opacity-60">Status</dt>
                                                <dd className="font-medium" style={{ color: st.color }}>{st.label}</dd>
                                                <dt className="opacity-60">Location</dt>
                                                <dd>{whereOf(r)}</dd>
                                                <dt className="opacity-60">Last seen</dt>
                                                <dd>{r.online ? "Now" : ago(r.lastSeen)}</dd>
                                                <dt className="opacity-60">Users online</dt>
                                                <dd className="tabular-nums">{r.activeUsers}</dd>
                                                <dt className="opacity-60">Sales (30 d)</dt>
                                                <dd className="tabular-nums">{r.sales30d.toLocaleString()}</dd>
                                                <dt className="opacity-60">Revenue (30 d)</dt>
                                                <dd className="tabular-nums">{money(r.revenue30d)}</dd>
                                                {r.model && <><dt className="opacity-60">Model</dt><dd>{r.model}</dd></>}
                                            </dl>
                                        </div>
                                    </Popup>
                                </Marker>
                            )
                        })}
                    </BaseMap>

                    {/* Legend */}
                    <div className="absolute bottom-3 left-3 z-[500] flex flex-wrap items-center gap-3 rounded-lg bg-white/95 text-gray-900 px-3 py-2 text-xs shadow">
                        {[["Online", "var(--color-primary)"], ["Offline", "#f59e0b"], ["Inactive", "#9ca3af"]].map(([l, c]) => (
                            <span key={l} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: c }} />{l}</span>
                        ))}
                        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full border-2 border-dashed border-gray-500" />Rough location</span>
                        <span className="text-gray-500">Bigger = more users online</span>
                    </div>
                    {data && placed.length === 0 && (
                        <div className="absolute inset-0 z-[500] flex items-center justify-center pointer-events-none">
                            <p className="rounded-lg bg-white/95 px-4 py-3 text-sm text-gray-700 shadow">No router has been placed on the map yet.</p>
                        </div>
                    )}
                </div>

                {/* Busiest + not placed */}
                <div className="flex flex-col gap-4 min-w-0">
                    <section className="rounded-xl bg-pale p-4 flex flex-col gap-3">
                        <h4 className="text-sm font-semibold">Busiest right now</h4>
                        {isLoading ? <div className="-mx-4"><SkeletonRows rows={5} end="pill" /></div> : (
                            <ul className="flex flex-col gap-1">
                                {[...shown].sort((a, b) => b.activeUsers - a.activeUsers || b.sales30d - a.sales30d).slice(0, 6).map(r => (
                                    <li key={r.id}>
                                        <button type="button" onClick={() => setFocus({ ...r })} className="w-full flex items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-text/[0.05]">
                                            <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ background: statusOf(r).color }} />
                                            <span className="min-w-0 flex-1">
                                                <span className="block text-sm truncate">{r.name}</span>
                                                <span className="block text-xs text-text/45 truncate">{r.tenantName}</span>
                                            </span>
                                            <span className="text-xs text-text/60 tabular-nums whitespace-nowrap">{r.activeUsers} online</span>
                                        </button>
                                    </li>
                                ))}
                                {shown.length === 0 && <li className="text-sm text-text/40 px-2 py-2">Nothing to show</li>}
                            </ul>
                        )}
                    </section>

                    {inexact.length > 0 && (
                        <section className="rounded-xl bg-pale p-4 flex flex-col gap-3">
                            <h4 className="text-sm font-semibold flex items-center gap-2">
                                <MapPinPlusIcon size={16} className="text-text/50" /> Needs an exact location ({inexact.length})
                            </h4>
                            <p className="text-xs text-text/45 -mt-1">The owner sets it on their Router page, standing next to the router.</p>
                            <ul className="flex flex-col gap-1 max-h-64 overflow-y-auto">
                                {inexact.map(r => (
                                    <li key={r.id} className="flex items-center gap-3 px-2 py-1.5">
                                        <span className="h-2 w-2 rounded-full shrink-0" style={{ background: statusOf(r).color }} />
                                        <span className="min-w-0 flex-1">
                                            <span className="block text-sm truncate">{r.name}</span>
                                            <span className="block text-xs text-text/45 truncate">{r.tenantName}{r.location && ` · ${r.location}`}</span>
                                        </span>
                                        {r.latitude != null && r.longitude != null
                                            ? <button type="button" onClick={() => setFocus({ ...r })} className="text-xs text-primary hover:underline whitespace-nowrap">Rough</button>
                                            : <span className="text-xs text-text/45 whitespace-nowrap">Not on map</span>}
                                    </li>
                                ))}
                            </ul>
                        </section>
                    )}
                </div>
            </div>
        </div>
    )
}

export default RouterMapPage
