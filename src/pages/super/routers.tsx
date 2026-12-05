import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { MagnifyingGlassIcon } from "@phosphor-icons/react"
import { SkeletonList, SkeletonTable } from "../../components/Skeleton"
import { platformApi, platformKeys, type PlatformRouter } from "../../api/platform"

const State = ({ r }: { r: PlatformRouter }) => {
    const [label, cls] = r.online
        ? ["Online", "bg-primary/10 text-primary"]
        : r.connected
            ? ["Offline", "bg-orange-400/10 text-orange-400"]
            : ["Not connected", "bg-danger/10 text-danger"]
    return <span className={`rounded-lg px-2.5 py-0.5 text-xs font-medium whitespace-nowrap bg-text/[0.04] ${cls}`}>{label}</span>
}

/** Every router on the platform, across tenants (read-only). */
const Routers = () => {
    const { data, isLoading } = useQuery({ queryKey: platformKeys.routers, queryFn: platformApi.routers, refetchInterval: 60_000 })
    const [search, setSearch] = useState("")

    const rows = useMemo(() => {
        const t = search.trim().toLowerCase()
        const all = data ?? []
        return t ? all.filter(r => [r.name, r.tenantName, r.location, r.model].some(v => v?.toLowerCase().includes(t))) : all
    }, [data, search])

    return (
        <div className="flex flex-col gap-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h3 className="text-xl font-semibold">Routers</h3>
                    <p className="text-sm text-text/40">
                        {data ? `${data.filter(r => r.online).length} of ${data.length} online` : "All tenants' routers"}
                    </p>
                </div>
                <div className="bg-field rounded-lg h-10 flex items-center w-full sm:w-72 px-3 gap-2 focus-within:ring-2 focus-within:ring-primary/30">
                    <MagnifyingGlassIcon size={16} className="text-text/40" />
                    <input className="bg-transparent outline-none w-full text-sm" placeholder="Search router or tenant" value={search} onChange={e => setSearch(e.target.value)} />
                </div>
            </div>


            {/* Mobile: cards */}
            <div className="md:hidden flex flex-col gap-3">
                {isLoading && <SkeletonList rows={4} />}
                {!isLoading && rows.length === 0 && <p className="py-8 text-center text-sm text-text/40">No routers</p>}
                {rows.map(r => (
                    <div key={r.id} className="rounded-lg p-4 flex flex-col gap-2 bg-text/[0.04]">
                        <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                                <p className="font-medium truncate">{r.name}{!r.isActive && <span className="ml-2 text-xs text-text/40">(inactive)</span>}</p>
                                <p className="text-xs text-text/50 truncate">{r.tenantName || `#${r.tenantId}`}{r.location && ` · ${r.location}`}</p>
                            </div>
                            <State r={r} />
                        </div>
                        <p className="text-xs text-text/40">Last seen {r.lastSeen ? new Date(r.lastSeen).toLocaleString() : "never"}</p>
                    </div>
                ))}
            </div>

            <div className="hidden md:block rounded-lg overflow-x-auto bg-text/[0.04]">
                <table className="w-full text-sm">
                    <thead className="text-left text-xs text-text/40">
                        <tr>
                            <th className="px-4 py-2 font-medium">Router</th>
                            <th className="px-4 py-2 font-medium">Tenant</th>
                            <th className="px-4 py-2 font-medium">Status</th>
                            <th className="px-4 py-2 font-medium">Last seen</th>
                            <th className="px-4 py-2 font-medium">Added</th>
                        </tr>
                    </thead>
                    <tbody>
                        {isLoading && <tr><td colSpan={5} className="p-2"><SkeletonTable rows={5} cols={5} /></td></tr>}
                        {!isLoading && rows.length === 0 && (
                            <tr><td colSpan={5} className="px-4 py-8 text-center text-text/40">No routers</td></tr>
                        )}
                        {rows.map(r => (
                            <tr key={r.id} className="transition-colors hover:bg-text/[0.04]">
                                <td className="px-4 py-3">
                                    <p className="font-medium whitespace-nowrap">
                                        {r.name}
                                        {!r.isActive && <span className="ml-2 text-xs text-text/40">(inactive)</span>}
                                    </p>
                                    <p className="text-xs text-text/40">{[r.model, r.location].filter(Boolean).join(" · ")}</p>
                                </td>
                                <td className="px-4 py-3 whitespace-nowrap">{r.tenantName || `#${r.tenantId}`}</td>
                                <td className="px-4 py-3"><State r={r} /></td>
                                <td className="px-4 py-3 whitespace-nowrap text-text/60">{r.lastSeen ? new Date(r.lastSeen).toLocaleString() : "Never"}</td>
                                <td className="px-4 py-3 whitespace-nowrap text-text/60">{new Date(r.createdAt).toLocaleDateString()}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    )
}

export default Routers
