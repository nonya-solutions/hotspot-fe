import { useState } from "react"
import Table, { ColumnOverride } from "../../components/Table"
import { ResourcePermissions } from "../../forms/roles"
import { Base } from "../../components/core"
// import StatCard from "../../components/StatCard"
import StatusPill from "../../components/StatusPill"

export interface Role extends Base {
    name: string
    permissions: ResourcePermissions[]
    isSystem: boolean
}

// const CHART_INK = "currentColor"
// const PIE_COLORS_OPACITY = [0.8, 0.2]

// const chartTooltipStyle = {
//     contentStyle: { background: "transparent", border: "none", padding: 0 },
//     wrapperClassName: "!bg-overlay !border-0 !ring-1 !ring-text/10 !text-text !rounded-lg !text-xs !px-3 !py-2 !shadow-md",
// }

const Roles = () => {
    const [roles] = useState<Role[]>([
        { ID: 2, name: "Hotspot Admin", isSystem: true, permissions: [{ actions: ["delete"], resource: "users" }, { resource: "vouchers", actions: ["delete"] }] },
        { ID: 5, name: "Agent", isSystem: true, permissions: [{ actions: ["read"], resource: "vouchers" }] },
    ])

    const [search, setSearch] = useState("")

    const filteredRoles = roles.filter(r => r.name.toLowerCase().includes(search.toLowerCase()))

    // const stats = useMemo(() => {
    //     const total = roles.length
    //     const system = roles.filter(r => r.isSystem).length
    //     const custom = total - system
    //     const avgPermissions =
    //         total === 0
    //             ? 0
    //             : Math.round(
    //                 roles.reduce((sum, r) => sum + r.permissions.reduce((s, p) => s + p.actions.length, 0), 0) /
    //                 total
    //             )
    //     return { total, system, custom, avgPermissions }
    // }, [roles])

    // const permissionsByResource = useMemo(() => {
    //     const counts = new Map<string, number>()
    //     roles.forEach(r => {
    //         r.permissions.forEach(p => {
    //             counts.set(p.resource, (counts.get(p.resource) ?? 0) + p.actions.length)
    //         })
    //     })
    //     return Array.from(counts.entries()).map(([resource, count]) => ({ resource, count }))
    // }, [roles])

    // const originSplit = useMemo(
    //     () => [
    //         { name: "System", value: stats.system },
    //         { name: "Custom", value: stats.custom },
    //     ],
    //     [stats]
    // )

    const overrides: Partial<Record<keyof Role, ColumnOverride<Role>>> = {
        isSystem: {
            label: "Type",
            render: (_v, row) => (
                <StatusPill status={row.isSystem ? "System" : "Custom"} tone={row.isSystem ? "neutral" : "positive"} />
            ),
        },
        permissions: {
            label: "Permissions",
            render: (_v, row) => {
                const count = row.permissions.reduce((s, p) => s + p.actions.length, 0)
                return <span className="text-text/60 text-sm">{count} granted</span>
            },
        },
    }

    return (
        <div className="flex flex-col gap-4">
            <div>
                <h3 className="text-xl font-semibold">Role Management</h3>
                <p className="text-sm text-text/40">view user roles and permissions (read-only)</p>
            </div>

            {/* <div className="flex flex-wrap gap-3">
                <StatCard icon={<UsersIcon size={16} weight="fill" />} to="/admin/users" label="Total roles" title={String(stats.total)} />
                <StatCard icon={<ShieldCheckIcon size={16} weight="fill" />} label="System roles" title={String(stats.system)} caption="Built-in, non-deletable" />
                <StatCard icon={<KeyIcon size={16} weight="fill" />} to="/admin/users" label="Custom roles" title={String(stats.custom)} />
                <StatCard icon={<KeyIcon size={16} weight="fill" />} label="Avg. permissions" title={String(stats.avgPermissions)} caption="Per role" />
            </div> */}

            {/* <div className="flex flex-col lg:flex-row gap-4"> */}
            {/* <div className="rounded-xl p-4 flex-1 text-text bg-pale">
                    <p className="text-sm text-text/60 mb-2">Permissions granted by resource</p>
                    <ResponsiveContainer width="100%" height={200}>
                        <BarChart data={permissionsByResource}>
                            <XAxis dataKey="resource" axisLine={{ stroke: "currentColor", strokeOpacity: 0.2 }} tickLine={false} fontSize={12} />
                            <YAxis axisLine={{ stroke: "currentColor", strokeOpacity: 0.2 }} tickLine={false} fontSize={12} />
                            <Tooltip cursor={false} {...chartTooltipStyle} />
                            <Bar dataKey="count" fill={CHART_INK} fillOpacity={0.7} radius={[4, 4, 0, 0]} />
                        </BarChart>
                    </ResponsiveContainer>
                </div> */}

            {/* <div className="rounded-xl p-4 w-full lg:w-64 text-text bg-pale">
                    <p className="text-sm text-text/60 mb-2">System vs custom</p>
                    <ResponsiveContainer width="100%" height={200}>
                        <PieChart>
                            <Pie data={originSplit} dataKey="value" nameKey="name" innerRadius={40} outerRadius={70} stroke="none">
                                {originSplit.map((_, i) => (
                                    <Cell key={i} fill={CHART_INK} fillOpacity={PIE_COLORS_OPACITY[i % PIE_COLORS_OPACITY.length]} />
                                ))}
                            </Pie>
                            <Tooltip cursor={false} {...chartTooltipStyle} />
                        </PieChart>
                    </ResponsiveContainer>
                </div> */}
            {/* </div> */}

            <div className="py-4 flex gap-3">
                <input
                    className="bg-field flex-1 min-w-0 rounded-lg h-12 p-4 outline-none"
                    placeholder="Filter roles..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                />
            </div>

            <Table
                data={filteredRoles}
                overrides={overrides}
            // onSelectionChange={setSelectedRoles}
            />


        </div>
    )
}

export default Roles