import { useLive } from "../../live/stream"
import {
    CalendarIcon,
    DownloadSimple,
    TrashIcon,
    Ticket,
    CurrencyDollar,
    Gift,
} from "@phosphor-icons/react"
import { useEffect, useState } from "react"
import Table, { ColumnOverride, RowActionsMenu, TextCrop } from "../../components/Table"
import { channelLabel } from "../../utils/channel"
import DatePicker from "../../components/DatePicker"
import { exportToCSV } from "../../utils/export"
import { printReceipt } from "../../utils/receipt"
import Modal from "../../components/Modal"
import StatCard from "../../components/StatCard"
import { Base } from "../../components/core"
import { Get, Post } from "../../api/index"
import {
    ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, LabelList
} from "recharts"
import { notifySuccess, pretty } from "../../utils/notify"
import { SkeletonChart } from "../../components/Skeleton"

export interface Sale extends Base {
    username: string
    status: "PROVISIONED" | "USED" | "EXPIRED"
    packageId: number | null
    package?: { id: number; name: string; price: { value: number; currency: string } } | null
    userId: number | null
    agentId: number | null
    channel: string
    isVoucher?: boolean
    payer: string
    payerName: string
    soldAt: string | null
    firstLogin?: string
    macAddress?: string
    deviceName?: string
}

interface FilterColumn {
    column: string
    operator: string
    value: unknown
}

interface APIRequest {
    pagination: { limit: number; page: number; total: number }
    columns: FilterColumn[]
    search: string
}

interface SaleListResponse {
    sales: Sale[]
}

interface RevenueByCurrency {
    currency: string
    total: number
}

interface DailySales {
    date: string
    sales: number
}

interface SaleStats {
    totalSales: number
    paidSales: number
    freeSales: number
    revenue: RevenueByCurrency[]
    unpricedSales: number
    daily: DailySales[]
}

type DateTimeMode = "full" | "time" | "date"

const PAGE_SIZE = 10

const chartTooltipStyle = {
    contentStyle: { background: "transparent", border: "none", padding: 0 },
    wrapperStyle: { maxWidth: "min(90vw, 280px)", whiteSpace: "normal" },
    wrapperClassName: "!bg-overlay !border-0 !ring-1 !ring-text/10 !text-text !rounded-lg !text-xs !px-3 !py-2 !shadow-md !max-w-[min(90vw,280px)]",
}

const formatRevenue = (revenue: RevenueByCurrency[] | undefined) => {
    if (!revenue || revenue.length === 0) return "—"
    return revenue.map((r) => `${r.currency} ${r.total.toLocaleString()}`).join(" · ")
}

const formatDateTime = (value: unknown, mode: DateTimeMode = "full") => {
    if (value == null || value === "") return "—"
    const date = new Date(String(value))
    if (Number.isNaN(date.getTime())) return String(value)

    const dateOptions: Intl.DateTimeFormatOptions = {
        year: "numeric",
        month: "short",
        day: "2-digit",
    }
    const timeOptions: Intl.DateTimeFormatOptions = {
        hour: "2-digit",
        minute: "2-digit",
    }

    switch (mode) {
        case "date":
            return date.toLocaleDateString(undefined, dateOptions)
        case "time":
            return date.toLocaleTimeString(undefined, timeOptions)
        default:
            return date.toLocaleString(undefined, { ...dateOptions, ...timeOptions })
    }
}

export default function Sales() {
    const [sales, setSales] = useState<Sale[]>([])
    const [totalSales, setTotalSales] = useState(0)
    const [loading, setLoading] = useState(true)

    const [stats, setStats] = useState<SaleStats | null>(null)

    const [search, setSearch] = useState("")
    const [debouncedSearch, setDebouncedSearch] = useState("")
    const [page, setPage] = useState(1)
    const [startDate, setStartDate] = useState("")
    const [endDate, setEndDate] = useState("")

    const [viewingItem, setViewingItem] = useState<Sale | null>(null)
    const [selectedItems, setSelectedItems] = useState<Sale[]>([])
    const [deleting, setDeleting] = useState(false)

    useEffect(() => {
        const handle = setTimeout(() => setDebouncedSearch(search), 350)
        return () => clearTimeout(handle)
    }, [search])

    useEffect(() => { setPage(1) }, [debouncedSearch, startDate, endDate])

    // quiet: live refreshes reload in place, without the loading state.
    const loadSales = async (quiet = false) => {
        if (!quiet) setLoading(true)
        try {
            const body: APIRequest = {
                pagination: { limit: PAGE_SIZE, page, total: 0 },
                columns: (() => {
                    const cols: FilterColumn[] = []
                    if (startDate) cols.push({ column: "sold_at", operator: ">=", value: startDate })
                    if (endDate) cols.push({ column: "sold_at", operator: "<=", value: endDate })
                    return cols
                })(),
                search: debouncedSearch,
            }
            const res = await Post<SaleListResponse, APIRequest>("sales/list", body)
            if (res.status < 400) {
                setSales(res.data.sales ?? [])
                setTotalSales(res.pagination?.total ?? 0)
            }
        } catch {
            // already shown as a toast by the API client
        } finally {
            setLoading(false)
        }
    }

    useLive(["sale", "voucher"], () => {
        loadSales(true)
        loadStats()
    })

    const loadStats = async () => {
        try {
            const res = await Get<SaleStats>("sales/stats")
            if (res.status < 400) setStats(res.data)
        } catch { /* supplementary */ }
    }

    useEffect(() => { loadSales() }, [page, debouncedSearch, startDate, endDate])
    useEffect(() => { loadStats() }, [startDate, endDate])

    // Rows stay until the server confirms, so the button can show progress.
    const deleteSelected = async () => {
        const ids = selectedItems.map((s) => s.ID) as number[]
        setDeleting(true)
        try {
            const res = await Post<null, { ids: number[] }>("sales/bulk-delete", { ids })
            if (res.status < 400) {
                notifySuccess(pretty(res.msg))
                setSales((prev) => prev.filter((s) => !ids.includes(s.ID as number)))
                setSelectedItems([])
                await loadSales()
                await loadStats()
            }
        } catch {
            // already shown as a toast by the API client
        } finally {
            setDeleting(false)
        }
    }

    const totalPages = Math.max(1, Math.ceil(totalSales / PAGE_SIZE))

    const chartData = (stats?.daily ?? []).map((d) => ({
        name: new Date(d.date).toLocaleDateString(undefined, { weekday: "short" }),
        date: d.date,
        sales: d.sales,
    }))

    const price = (row: Sale) => {
        const p = row.package?.price
        if (!p || !p.value) return "Free"
        return `${p.currency} ${Number(p.value).toLocaleString()}`
    }

    // "price" is a virtual column (rendered from row.package), not a field of Sale.
    const overrides: Partial<Record<keyof Sale | "price", ColumnOverride<Sale>>> = {
        username: {
            label: "Voucher",
            render: (v) => <span className="font-mono text-sm"><TextCrop text={String(v)} maxWidth="max-w-[140px]" /></span>
        },
        package: {
            label: "Package",
            render: (_v, row) => <span className="font-medium">{row.package?.name ?? "—"}</span>
        },
        price: {
            label: "Amount",
            render: (_v: unknown, row: Sale) => <span className="whitespace-nowrap">{price(row)}</span>
        },
        channel: {
            label: "Sold via",
            render: (v) => <span className="text-xs px-2 py-0.5 rounded-lg bg-text/[0.06] text-text/70 whitespace-nowrap">{channelLabel(String(v || ""))}</span>
        },
        payer: {
            label: "Customer",
            render: (_v, row) => row.payer || row.payerName
                ? <span className="flex flex-col"><span>{row.payerName || row.payer}</span>{row.payerName && row.payer && <span className="text-xs text-text/40">{row.payer}</span>}</span>
                : <span className="text-text/40">—</span>
        },
        soldAt: {
            label: "Sold on",
            render: (v) => <span className="flex items-center gap-1.5 whitespace-nowrap"><CalendarIcon className="text-text/40 shrink-0" />{formatDateTime(v)}</span>
        },
    } as Partial<Record<keyof Sale, ColumnOverride<Sale>>>

    const detailRows: { label: string; value: React.ReactNode; className?: string }[] = viewingItem
        ? [
            { label: "Voucher", value: viewingItem.username, className: "font-mono font-medium break-all" },
            { label: "Package", value: viewingItem.package?.name ?? "—", className: "font-semibold" },
            { label: "Amount", value: price(viewingItem) },
            { label: "Sold via", value: channelLabel(viewingItem.channel) },
            { label: "Customer", value: [viewingItem.payerName, viewingItem.payer].filter(Boolean).join(" · ") || "—" },
            { label: "Sold on", value: formatDateTime(viewingItem.soldAt ?? viewingItem.CreatedAt) },
            { label: "First used", value: viewingItem.firstLogin || "Not used yet" },
            { label: "Device", value: viewingItem.deviceName || "—" },
            { label: "MAC address", value: viewingItem.macAddress || "—", className: "font-mono" },
        ]
        : []

    const printSale = (v: Sale) => printReceipt({
        title: "Sale receipt",
        reference: v.username,
        amount: price(v),
        amountCaption: channelLabel(v.channel),
        lines: [
            { label: "Voucher", value: v.username, mono: true },
            { label: "Package", value: v.package?.name },
            { label: "Customer", value: v.payerName },
            { label: "Phone", value: v.payer, mono: true },
            { label: "Sold on", value: formatDateTime(v.soldAt ?? v.CreatedAt) },
            { label: "First used", value: v.firstLogin },
            { label: "Device", value: v.deviceName },
            { label: "MAC address", value: v.macAddress, mono: true },
        ],
    })

    return (
        <div className="flex flex-col gap-4 sm:gap-6 w-full pb-10 min-w-0">

            {/* Stat cards: stacked on mobile, 2 cols on sm, 3 cols on lg */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 [&>*]:min-w-0 [&>*]:w-full">
                <StatCard loading={loading} icon={<Ticket size={18} weight="fill" />} to="/admin/vouchers" label="Total Sales" title={String(stats?.totalSales ?? totalSales)} caption="Vouchers distributed" />
                <StatCard loading={loading}
                    icon={<CurrencyDollar size={18} weight="fill" />}
                    to="/admin/transactions" label="Estimated Revenue"
                    title={formatRevenue(stats?.revenue)}
                    caption={stats && stats.unpricedSales > 0 ? `${stats.unpricedSales} sale(s) excluded — package missing` : "From paid packages"}
                />
                <StatCard loading={loading} icon={<Gift size={18} weight="fill" />} to="/admin/vouchers" label="Free Allocations" title={String(stats?.freeSales ?? 0)} caption="Zero-cost vouchers" />
            </div>

            {/* Chart: fixed-height wrapper so ResponsiveContainer can resolve 100% height */}
            <div className="rounded-xl p-3 sm:p-4 text-text bg-pale">
                <h3 className="text-sm text-text/60 mb-4">Sales Performance (7d)</h3>
                <div className="h-[240px] sm:h-[320px] lg:h-[40vh] lg:min-h-[320px] w-full">
                    {loading && !stats ? <SkeletonChart height="100%" /> : chartData.length === 0 ? (
                        <div className="h-full flex items-center justify-center text-sm text-text/40">No sales data yet</div>
                    ) : (
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={chartData} margin={{ top: 20, right: 8, left: 0, bottom: 8 }}>
                                <XAxis
                                    dataKey="name"
                                    axisLine={{ stroke: "currentColor", strokeOpacity: 0.2 }}
                                    tickLine={false}
                                    tick={{ fontSize: 12, className: "fill-text/60" }}
                                />
                                <YAxis
                                    axisLine={{ stroke: "currentColor", strokeOpacity: 0.2 }}
                                    tickLine={false}
                                    allowDecimals={false}
                                    width={40}
                                    tick={{ fontSize: 12, className: "fill-text/60" }}
                                    label={{
                                        value: "Sales",
                                        angle: -90,
                                        position: "insideLeft",
                                        className: "fill-text/60",
                                        style: { fontSize: 12, textAnchor: "middle" },
                                    }}
                                />
                                <Tooltip cursor={false} {...chartTooltipStyle} />
                                <Bar dataKey="sales" fill="var(--chart-3)" maxBarSize={48} radius={[6, 6, 0, 0]}>
                                    <LabelList
                                        dataKey="sales"
                                        position="top"
                                        className="fill-text"
                                        style={{ fontSize: 12 }}
                                    />
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    )}
                </div>
            </div>

            {/* Toolbar */}
            <div className="py-2">
                {selectedItems.length > 0 ? (
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between w-full gap-3 bg-pale p-4 rounded-lg">
                        <span className="text-sm font-medium">{selectedItems.length} row(s) selected</span>
                        <div className="flex gap-3">
                            <button type="button" onClick={() => setSelectedItems([])} disabled={deleting} className="disabled:opacity-50 flex-1 sm:flex-none h-11 px-5 rounded-lg hover:bg-text/5 bg-text/[0.04]">Cancel</button>
                            <button type="button" onClick={deleteSelected} disabled={deleting} className="disabled:opacity-60 flex-1 sm:flex-none flex items-center justify-center gap-2 h-11 px-5 rounded-lg bg-danger text-paper">
                                <TrashIcon size={16} weight="fill" /> {deleting ? "Deleting…" : "Delete selected"}
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between w-full gap-3">
                        <input
                            className="bg-field rounded-lg h-12 px-4 text-sm outline-none w-full lg:max-w-sm"
                            placeholder="Search by code, phone, name, channel..."
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                        />
                        <div className="flex flex-wrap items-center gap-3">
                            <div className="w-full sm:w-auto">
                                <DatePicker start={startDate} setStart={setStartDate} end={endDate} setEnd={setEndDate} />
                            </div>
                            <button
                                type="button"
                                onClick={() => exportToCSV(sales.map(v => ({
                                    voucher: v.username, package: v.package?.name ?? "", amount: price(v), soldVia: channelLabel(v.channel),
                                    customer: v.payerName, phone: v.payer, soldOn: formatDateTime(v.soldAt ?? v.CreatedAt), device: v.deviceName ?? "", macAddress: v.macAddress ?? "",
                                })), "sales.csv")}
                                className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 h-12 rounded-lg text-sm hover:bg-pale bg-text/[0.04]"
                            >
                                <DownloadSimple /> Export
                            </button>
                        </div>
                    </div>
                )}
            </div>


            {/* Horizontal scroll on narrow screens so table columns don't crush */}
            <div className="w-full max-w-full overflow-x-auto">
                <Table
                loading={loading}
                    pagination={{ currentPage: page, totalPages, onPageChange: setPage, pageSize: PAGE_SIZE, totalRows: totalSales }}
                    data={sales}
                    overrides={overrides}
                    columns={["username", "package", "price", "channel", "payer", "soldAt"] as unknown as (keyof Sale)[]}
                    onSelectionChange={setSelectedItems}
                    renderRowActions={(sale) => (
                        <RowActionsMenu onDetails={() => setViewingItem(sale)} />
                    )}
                />
            </div>

            <Modal open={!!viewingItem} position="right" onClose={() => setViewingItem(null)}>
                <div className="flex flex-col gap-6 p-2 w-full max-w-full">
                    <div>
                        <h2 className="text-lg font-semibold">Sale details</h2>
                        <p className="text-sm text-text/60">Who bought which voucher, and when</p>
                    </div>
                    {viewingItem && (
                        <div className="flex flex-col gap-3 sm:gap-4 text-sm">
                            {detailRows.map((row) => (
                                <div key={row.label} className="bg-pale p-3 rounded-lg flex flex-col gap-1">
                                    <span className="text-xs text-text/50">{row.label}</span>
                                    <span className={row.className}>{row.value}</span>
                                </div>
                            ))}
                        </div>
                    )}
                    <div className="pt-2 sm:pt-4 flex flex-col-reverse sm:flex-row gap-2">
                        <button type="button" onClick={() => setViewingItem(null)} className="flex-1 h-11 rounded-lg hover:bg-pale font-medium bg-text/[0.04]">
                            Close
                        </button>
                        <button type="button" onClick={() => viewingItem && printSale(viewingItem)} className="flex-1 h-11 rounded-lg hover:bg-pale font-medium bg-text/[0.04]">
                            Print Receipt
                        </button>
                    </div>
                </div>
            </Modal>
        </div>
    )
}