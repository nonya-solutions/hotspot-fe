import { PlusIcon, PackageIcon, CurrencyCircleDollarIcon, LightningIcon, CheckCircleIcon } from "@phosphor-icons/react"
import { useMemo, useState } from "react"
import Table, { ColumnOverride, RowActionsMenu } from "../../components/Table"
import Switch from "../../components/Switch"
import Modal from "../../components/Modal"
import PackageFormModal, { PackageFormValues } from "../../forms/package"
import { Base, formatUGX } from "../../components/core"
import StatCard from "../../components/StatCard"
import { Post, Put } from "../../api/index"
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
import { seriesColor } from "../../utils/chart"
import { notifySuccess, pretty } from "../../utils/notify"
import { getCurrency } from "../../utils/currency"
import { useLive } from "../../live/stream"
import { useKept } from "../../hooks/kept"
import { SkeletonChart } from "../../components/Skeleton"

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

/* ---------- Free access ---------- */

const FREE_SHOWN = "portal.freeAccessShown"
/** Free access is not a stored package; real ones have an ID above 0. */
const FREE_ID = 0

interface SettingsResponse {
    settings?: Record<string, string>
    platform?: Record<string, string>
}

/**
 * Free access as a row among the packages, where the super admin has allowed
 * it. The owner may turn it off; only the super admin can turn it on again
 * or change its limits. `like` gives it the columns of a real package.
 */
const freeRow = (s: Record<string, string>, like?: Package): Package | null => {
    if (s["portal.freeAccess"] !== "true") return null
    const minutes = Number(s["portal.freeAccessMinutes"]) || 480
    const mbps = Number(s["portal.freeAccessSpeedMbps"])
    return {
        ...like,
        ID: FREE_ID,
        name: "Free access",
        price: "0",
        duration: minutes >= 120 && minutes % 60 === 0 ? `${minutes / 60} HRS` : `${minutes} MINS`,
        dataLimit: "Unlimited",
        speedLimit: mbps > 0 ? `${mbps}mbps` : "Unlimited",
        isActive: s[FREE_SHOWN] !== "false",
    } as Package
}

/** Parses "UGX 1000" / "1000" into a plain number for charting. */
const parsePrice = (price: string) => Number(price.replace(/[^\d.]/g, "")) || 0

const PIE_COLORS = ["var(--chart-1)", "var(--chart-track)"]

const chartTooltipStyle = {
    contentStyle: { background: "transparent", border: "none", padding: 0 },
    wrapperStyle: { maxWidth: "min(90vw, 280px)", whiteSpace: "normal" },
    wrapperClassName: "!bg-overlay !border-0 !ring-1 !ring-text/10 !text-text !rounded-lg !text-xs !px-3 !py-2 !shadow-md !max-w-[min(90vw,280px)]",
}

const Packages = () => {
    const [packages, setPackages] = useState<Package[]>([])

    const [search, setSearch] = useState("")
    const [modalOpen, setModalOpen] = useState(false)
    const [editingPackage, setEditingPackage] = useState<Package | null>(null)
    const [submitting, setSubmitting] = useState(false)

    const { loading, reload: loadPackages } = useKept<PackageListResponse>("packages", data => setPackages(data.packages ?? []))

    // Another tab/admin changed packages: refresh in the background.
    useLive(["package"], () => { void loadPackages() })

    const [settings, setSettings] = useState<Record<string, string>>({})
    const { reload: loadSettings } = useKept<SettingsResponse>("settings", d => setSettings({ ...d.settings, ...d.platform }))
    const [confirmFree, setConfirmFree] = useState(false)
    const free = freeRow(settings, packages[0])

    const turnFreeOff = async () => {
        setConfirmFree(false)
        setSettings(prev => ({ ...prev, [FREE_SHOWN]: "false" }))
        try {
            const res = await Put<unknown, { key: string; value: string }>("settings", { key: FREE_SHOWN, value: "false" })
            if (res.status < 400) {
                notifySuccess("Free access turned off")
                void loadSettings()
                return
            }
        } catch {
            // already shown as a toast by the API client
        }
        setSettings(prev => ({ ...prev, [FREE_SHOWN]: "true" }))
    }

    const filteredPackages = (free ? [free, ...packages] : packages).filter(p =>
        p.name.toLowerCase().includes(search.toLowerCase())
    )

    const handleSubmit = async (values: PackageFormValues) => {
        setSubmitting(true)
        try {
            if (editingPackage) {
                const res = await Put<Package, PackageFormValues>(
                    `packages/${editingPackage.ID}`,
                    values
                )
                if (res.status >= 400) {
                    return
                } else {
                    notifySuccess(pretty(res.msg))
                }
                setPackages(prev =>
                    prev.map(p => (p.ID === editingPackage.ID ? res.data : p))
                )
            } else {
                const res = await Post<Package, PackageFormValues>("packages", values)
                if (res.status >= 400) {
                    return
                } else {
                    notifySuccess(pretty(res.msg))
                }
                setPackages(prev => [res.data, ...prev])
            }
            setModalOpen(false)
        } catch {
            // already shown as a toast by the API client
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
                setPackages(prev =>
                    prev.map(p => (p.ID === pkg.ID ? { ...p, isActive: pkg.isActive } : p))
                )
            } else {
                    notifySuccess(pretty(res.msg))
                }
        } catch {
            setPackages(prev =>
                prev.map(p => (p.ID === pkg.ID ? { ...p, isActive: pkg.isActive } : p))
            )
        }
    }

    const overrides: Partial<Record<keyof Package, ColumnOverride<Package>>> = {
        name: {
            label: "Package name",
            render: (_v, row) => row.ID !== FREE_ID ? row.name : (
                <div>
                    <p>{row.name}</p>
                    <p className="text-xs font-normal text-text/50">{row.isActive ? "One tap connects, no payment" : "Contact NonyFi to turn it back on"}</p>
                </div>
            ),
        },
        price: { label: "Price", render: (v) => <span>{Number(v) ? formatUGX(Number(v)) : "Free"}</span> },
        duration: { label: "Validity" },
        dataLimit: { label: "Data allowance" },
        speedLimit: { label: "Max speed" },
        isActive: {
            label: "Status",
            render: (_v, row) => row.ID === FREE_ID ? (
                <Switch checked={row.isActive} disabled={!row.isActive} onChange={() => setConfirmFree(true)} aria-label="Free access" />
            ) : (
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


            {/* Stat cards */}
            <div className="flex flex-wrap gap-3">
                <StatCard loading={loading}
                    icon={<PackageIcon size={18} weight="fill" />}
                    to="/admin/vouchers" label="Total packages"
                    title={String(stats.total)}
                    caption="All packages you've created"
                />
                <StatCard loading={loading}
                    icon={<CheckCircleIcon size={18} weight="fill" />}
                    to="/admin/vouchers" label="Active packages"
                    title={String(stats.active)}
                    caption={`${stats.total - stats.active} inactive`}
                />
                <StatCard loading={loading}
                    icon={<CurrencyCircleDollarIcon size={18} weight="fill" />}
                    to="/admin/sales" label="Average price"
                    title={`${getCurrency()} ${stats.avgPrice.toLocaleString()}`}
                    caption="Across all packages"
                />
                <StatCard loading={loading}
                    icon={<LightningIcon size={18} weight="fill" />}
                    to="/admin/analytics" label="Unlimited data"
                    title={String(stats.unlimited)}
                    caption="Packages with no data cap"
                />
            </div>

            {/* Charts */}
            <div className="flex flex-col lg:flex-row gap-4">
                <div className="flex-1 min-w-0 rounded-xl p-4 text-text bg-pale">
                    <p className="text-sm font-medium mb-3">Price by package</p>
                    <div className="h-56">
                        {loading ? <SkeletonChart height={"100%"} /> : (
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={priceChartData}>
                                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "currentColor" }} axisLine={{ stroke: "currentColor", strokeOpacity: 0.2 }} tickLine={false} interval={0} />
                                    <YAxis tick={{ fontSize: 11, fill: "currentColor" }} axisLine={{ stroke: "currentColor", strokeOpacity: 0.2 }} tickLine={false} />
                                    <Tooltip
                                        cursor={false}
                                        {...chartTooltipStyle}
                                        formatter={(value?: ValueType) => [`${getCurrency()} ${Number(value ?? 0).toLocaleString()}`, "Price"]}
                                    />
                                    <Bar dataKey="price" maxBarSize={48} radius={[6, 6, 0, 0]}>
                                        {priceChartData.map((_, i) => <Cell key={i} fill={seriesColor(i)} />)}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        )}
                    </div>
                </div>

                <div className="w-full lg:w-72 shrink-0 rounded-xl p-4 text-text bg-pale">
                    <p className="text-sm font-medium mb-3">Active vs inactive</p>
                    <div className="h-56">
                        {loading ? <SkeletonChart height={"100%"} /> : (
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
                                            <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                                        ))}
                                    </Pie>
                                    <Tooltip cursor={false} {...chartTooltipStyle} />
                                </PieChart>
                            </ResponsiveContainer>
                        )}
                    </div>
                </div>
            </div>

            {/* Toolbar: search / create. Packages are not deleted (vouchers and sales point at them): turn one off instead. */}
            <div className="py-4 flex gap-3">
                        <input
                            className="bg-field flex-1 min-w-0 rounded-lg h-12 p-4 outline-none"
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
                            className="flex items-center gap-2 sm:gap-3 px-3 sm:px-4 h-12 bg-primary rounded-lg text-paper whitespace-nowrap shrink-0"
                        >
                            <PlusIcon />
                            <span>create package</span>
                        </button>
            </div>


            <Table
                loading={loading}
                data={filteredPackages}
                overrides={overrides}
                renderRowActions={pkg => pkg.ID === FREE_ID ? null : (
                    <RowActionsMenu
                        onEdit={() => {
                            setEditingPackage(pkg)
                            setModalOpen(true)
                        }}
                    />
                )}
            />

            <Modal
                open={confirmFree}
                onClose={() => setConfirmFree(false)}
                actions={
                    <>
                        <button type="button" onClick={() => setConfirmFree(false)} className="h-10 px-5 rounded-lg text-sm bg-text/[0.05]">Cancel</button>
                        <button type="button" onClick={turnFreeOff} className="h-10 px-5 rounded-lg text-sm bg-danger text-white">Turn off</button>
                    </>
                }
            >
                <h3 className="text-lg font-semibold">Turn off free access?</h3>
                <p className="mt-2 text-sm text-text/60">Everyone on free access is disconnected now. You can't turn it back on yourself: only NonyFi can.</p>
            </Modal>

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