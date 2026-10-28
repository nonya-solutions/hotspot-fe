import { PlusIcon, TrashIcon, PackageIcon, CurrencyCircleDollarIcon, LightningIcon, CheckCircleIcon } from "@phosphor-icons/react"
import { useEffect, useMemo, useState } from "react"
import Table, { ColumnOverride, RowActionsMenu } from "../../components/Table"
import Switch from "../../components/Switch"
import PackageFormModal, { PackageFormValues } from "../../forms/package"
import { Base, formatUGX } from "../../components/core"
import StatCard from "../../components/StatCard"
import { Get, Post, Put, DeleteReq } from "../../api/index"
import {
    ResponsiveContainer,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    Tooltip,
    PieChart,
    Pie,
    Cell,
} from "recharts"
import { ValueType } from "recharts/types/component/DefaultTooltipContent"

export interface Package extends Base {
    name: string
    price: string
    duration: string
    dataLimit: string
    isActive: boolean
    speedLimit: string
}

interface PackageListResponse {
    packages: Package[]
}

/** Parses "UGX 1000" / "1000" into a plain number for charting. */
const parsePrice = (price: string) => Number(price.replace(/[^\d.]/g, "")) || 0

const PIE_COLORS_OPACITY = [0.8, 0.2]

const chartTooltipStyle = {
    contentStyle: { background: "transparent", border: "none", padding: 0 },
    wrapperStyle: { maxWidth: "min(90vw, 280px)", whiteSpace: "normal" },
    wrapperClassName: "!bg-pale !text-text !border !border-text/10 !rounded-lg !text-xs !px-3 !py-2 !shadow-lg !max-w-[min(90vw,280px)]",
}

const Packages = () => {
    const [packages, setPackages] = useState<Package[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)

    const [search, setSearch] = useState("")
    const [modalOpen, setModalOpen] = useState(false)
    const [editingPackage, setEditingPackage] = useState<Package | null>(null)
    const [selectedPackages, setSelectedPackages] = useState<Package[]>([])
    const [submitting, setSubmitting] = useState(false)

    const loadPackages = async () => {
        setLoading(true)
        setError(null)
        try {
            const res = await Get<PackageListResponse>("packages")
            if (res.status >= 400) {
                setError(res.msg)
            } else {
                setPackages(res.data.packages ?? [])
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : "failed to load packages")
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        loadPackages()
    }, [])

    const filteredPackages = packages.filter(p =>
        p.name.toLowerCase().includes(search.toLowerCase())
    )

    const handleSubmit = async (values: PackageFormValues) => {
        setSubmitting(true)
        setError(null)
        try {
            if (editingPackage) {
                const res = await Put<Package, PackageFormValues>(
                    `packages/${editingPackage.ID}`,
                    values
                )
                if (res.status >= 400) {
                    setError(res.msg)
                    return
                }
                setPackages(prev =>
                    prev.map(p => (p.ID === editingPackage.ID ? res.data : p))
                )
            } else {
                const res = await Post<Package, PackageFormValues>("packages", values)
                if (res.status >= 400) {
                    setError(res.msg)
                    return
                }
                setPackages(prev => [res.data, ...prev])
            }
            setModalOpen(false)
        } catch (err) {
            setError(err instanceof Error ? err.message : "failed to save package")
        } finally {
            setSubmitting(false)
        }
    }

    const toggleActive = async (pkg: Package, checked: boolean) => {
        // Optimistic update — revert if the request fails.
        setPackages(prev =>
            prev.map(p => (p.ID === pkg.ID ? { ...p, isActive: checked } : p))
        )
        try {
            const res = await Put<Package, { isActive: boolean }>(
                `packages/${pkg.ID}/active`,
                { isActive: checked }
            )
            if (res.status >= 400) {
                setError(res.msg)
                setPackages(prev =>
                    prev.map(p => (p.ID === pkg.ID ? { ...p, isActive: pkg.isActive } : p))
                )
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : "failed to update status")
            setPackages(prev =>
                prev.map(p => (p.ID === pkg.ID ? { ...p, isActive: pkg.isActive } : p))
            )
        }
    }

    const deletePackage = async (pkg: Package) => {
        const prevPackages = packages
        setPackages(prev => prev.filter(p => p.ID !== pkg.ID))
        try {
            const res = await DeleteReq<null>(`packages/${pkg.ID}`)
            if (res.status >= 400) {
                setError(res.msg)
                setPackages(prevPackages)
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : "failed to delete package")
            setPackages(prevPackages)
        }
    }

    const deleteSelected = async () => {
        const ids = selectedPackages.map(p => p.ID)
        const prevPackages = packages
        setPackages(prev => prev.filter(p => !ids.includes(p.ID)))
        try {
            // DeleteReq (this client) sends no body, so bulk delete can't ride
            // a DELETE request with a JSON payload — use POST instead, same
            // as the backend's DeleteMany handler expects.
            const res = await Post<null, { ids: number[] }>("packages/bulk-delete", { ids: ids as number[] })
            if (res.status >= 400) {
                setError(res.msg)
                setPackages(prevPackages)
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : "failed to delete packages")
            setPackages(prevPackages)
        } finally {
            setSelectedPackages([])
        }
    }

    const overrides: Partial<Record<keyof Package, ColumnOverride<Package>>> = {
        name: { label: "Package name" },
        price: { label: "Price", render: (v) => <span>{formatUGX(Number(v) || 0)}</span> },
        duration: { label: "Validity" },
        dataLimit: { label: "Data allowance" },
        speedLimit: { label: "Max speed" },
        isActive: {
            label: "Status",
            render: (_v, row) => (
                <Switch checked={row.isActive} onChange={checked => toggleActive(row, checked)} />
            ),
        },
    }

    /* ---------- Derived stats ---------- */

    const stats = useMemo(() => {
        const total = packages.length
        const active = packages.filter(p => p.isActive).length
        const avgPrice = total
            ? Math.round(packages.reduce((sum, p) => sum + parsePrice(p.price), 0) / total)
            : 0
        const unlimited = packages.filter(p => p.dataLimit.trim().toLowerCase() === "unlimited").length

        return { total, active, avgPrice, unlimited }
    }, [packages])

    const priceChartData = useMemo(
        () =>
            packages.map(p => ({
                name: p.name,
                price: parsePrice(p.price),
            })),
        [packages]
    )

    const statusChartData = useMemo(
        () => [
            { name: "Active", value: stats.active },
            { name: "Inactive", value: stats.total - stats.active },
        ],
        [stats]
    )

    return (
        <div className="flex flex-col gap-6">
            <div>
                <h3 className="text-xl font-semibold">Manage packages</h3>
                <p className="text-sm text-text/40">create & manage your hotspot packages</p>
            </div>

            {error && (
                <div className="rounded bg-danger/10 text-danger text-sm px-4 py-3 flex items-center justify-between">
                    <span>{error}</span>
                    <button type="button" onClick={() => setError(null)} className="text-danger/60">
                        dismiss
                    </button>
                </div>
            )}

            {/* Stat cards */}
            <div className="flex flex-wrap gap-3">
                <StatCard
                    icon={<PackageIcon size={18} weight="fill" />}
                    label="Total packages"
                    title={String(stats.total)}
                    caption="All packages you've created"
                />
                <StatCard
                    icon={<CheckCircleIcon size={18} weight="fill" />}
                    label="Active packages"
                    title={String(stats.active)}
                    caption={`${stats.total - stats.active} inactive`}
                />
                <StatCard
                    icon={<CurrencyCircleDollarIcon size={18} weight="fill" />}
                    label="Average price"
                    title={`UGX ${stats.avgPrice.toLocaleString()}`}
                    caption="Across all packages"
                />
                <StatCard
                    icon={<LightningIcon size={18} weight="fill" />}
                    label="Unlimited data"
                    title={String(stats.unlimited)}
                    caption="Packages with no data cap"
                />
            </div>

            {/* Charts */}
            <div className="flex flex-col lg:flex-row gap-4">
                <div className="flex-1 min-w-0 rounded-lg border border-text/10 p-4 text-text">
                    <p className="text-sm font-medium mb-3">Price by package</p>
                    <div className="h-56">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={priceChartData}>
                                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "currentColor" }} axisLine={false} tickLine={false} interval={0} />
                                <YAxis tick={{ fontSize: 11, fill: "currentColor" }} axisLine={false} tickLine={false} />
                                <Tooltip
                                    cursor={false}
                                    {...chartTooltipStyle}
                                    formatter={(value?: ValueType) => [`UGX ${Number(value ?? 0).toLocaleString()}`, "Price"]}
                                />
                                <Bar dataKey="price" fill="currentColor" fillOpacity={0.7} radius={[4, 4, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                <div className="w-full lg:w-72 shrink-0 rounded-lg border border-text/10 p-4 text-text">
                    <p className="text-sm font-medium mb-3">Active vs inactive</p>
                    <div className="h-56">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={statusChartData}
                                    dataKey="value"
                                    nameKey="name"
                                    stroke="none"
                                    innerRadius={45}
                                    outerRadius={70}
                                    paddingAngle={2}
                                >
                                    {statusChartData.map((_, i) => (
                                        <Cell key={i} fill="currentColor" fillOpacity={PIE_COLORS_OPACITY[i % PIE_COLORS_OPACITY.length]} />
                                    ))}
                                </Pie>
                                <Tooltip cursor={false} {...chartTooltipStyle} />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </div>

            {/* Toolbar: search / create, switches to a delete bar when rows are selected */}
            <div className="py-4 border-b flex gap-3 border-text/10">
                {selectedPackages.length > 0 ? (
                    <div className="flex items-center justify-between w-full gap-3">
                        <span className="text-sm text-text/60">
                            {selectedPackages.length} package{selectedPackages.length > 1 ? "s" : ""} selected
                        </span>
                        <div className="flex gap-3">
                            <button
                                type="button"
                                onClick={() => setSelectedPackages([])}
                                className="h-11 px-5 rounded border border-text/10 text-text/70"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={deleteSelected}
                                className="flex items-center gap-2 h-11 px-5 rounded bg-danger text-paper"
                            >
                                <TrashIcon size={16} weight="fill" />
                                Delete selected
                            </button>
                        </div>
                    </div>
                ) : (
                    <>
                        <input
                            className="bg-pale flex-1 rounded h-12 p-4 outline-none"
                            placeholder="search for packages"
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                        />
                        <button
                            type="button"
                            onClick={() => {
                                setEditingPackage(null)
                                setModalOpen(true)
                            }}
                            className="flex items-center gap-3 p-4 h-12 bg-primary rounded text-paper"
                        >
                            <PlusIcon />
                            <span>create package</span>
                        </button>
                    </>
                )}
            </div>

            {loading && <p className="text-sm text-text/40">Loading packages…</p>}

            <Table
                data={filteredPackages}
                overrides={overrides}
                onSelectionChange={setSelectedPackages}
                renderRowActions={pkg => (
                    <RowActionsMenu
                        onEdit={() => {
                            setEditingPackage(pkg)
                            setModalOpen(true)
                        }}
                        onDelete={() => deletePackage(pkg)}
                    />
                )}
            />

            <PackageFormModal
                open={modalOpen}
                onClose={() => setModalOpen(false)}
                onSubmit={handleSubmit}
                initialValue={editingPackage}
                submitting={submitting}
            />
        </div>
    )
}

export default Packages