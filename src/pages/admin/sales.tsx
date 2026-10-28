import {
    CalendarIcon,
    DownloadSimple,
    TrashIcon,
    Ticket,
    CurrencyDollar,
    Gift,
    PlusIcon,
} from "@phosphor-icons/react"
import { useEffect, useState } from "react"
import Table, { ColumnOverride, RowActionsMenu, TextCrop } from "../../components/Table"
import DatePicker from "../../components/DatePicker"
import { exportToCSV } from "../../utils/export"
import { printReceipt } from "../../utils/receipt"
import Skeleton from "../../components/Skeleton"
import Modal from "../../components/Modal"
import StatCard from "../../components/StatCard"
import { Base } from "../../components/core"
import { Get, Post } from "../../api/index"
import {
    ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, LabelList
} from "recharts"
import SaleFormModal, { SaleFormValues } from "../../forms/sale"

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
    wrapperClassName: "!bg-pale !text-text !border !border-text/10 !rounded-lg !text-xs !px-3 !py-2 !shadow-lg !max-w-[min(90vw,280px)]",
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
    const [error, setError] = useState<string | null>(null)

    const [stats, setStats] = useState<SaleStats | null>(null)

    const [search, setSearch] = useState("")
    const [debouncedSearch, setDebouncedSearch] = useState("")
    const [page, setPage] = useState(1)
    const [startDate, setStartDate] = useState("")
    const [endDate, setEndDate] = useState("")

    const [viewingItem, setViewingItem] = useState<Sale | null>(null)
    const [selectedItems, setSelectedItems] = useState<Sale[]>([])
    const [saleModalOpen, setSaleModalOpen] = useState(false)
    const [submitting, setSubmitting] = useState(false)

    useEffect(() => {
        const handle = setTimeout(() => setDebouncedSearch(search), 350)
        return () => clearTimeout(handle)
    }, [search])

    useEffect(() => { setPage(1) }, [debouncedSearch, startDate, endDate])

    const loadSales = async () => {
        setLoading(true)
        setError(null)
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
            if (res.status >= 400) {
                setError(res.msg)
            } else {
                setSales(res.data.sales ?? [])
                setTotalSales(res.pagination?.total ?? 0)
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : "Failed to load sales")
        } finally {
            setLoading(false)
        }
    }

    const loadStats = async () => {
        try {
            const res = await Get<SaleStats>("sales/stats")
            if (res.status < 400) setStats(res.data)
        } catch { /* supplementary */ }
    }

    useEffect(() => { loadSales() }, [page, debouncedSearch, startDate, endDate])
    useEffect(() => { loadStats() }, [startDate, endDate])

    const createSale = async (values: SaleFormValues) => {
        setSubmitting(true)
        try {
            const res = await Post<Sale, SaleFormValues>("sales", values)
            if (res.status >= 400) {
                setError(res.msg)
            } else {
                setSaleModalOpen(false)
                await loadSales()
                await loadStats()
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : "Failed to record sale")
        } finally {
            setSubmitting(false)
        }
    }

    const deleteSelected = async () => {
        const ids = selectedItems.map((s) => s.ID) as number[]
        const prevSales = sales
        setSales((prev) => prev.filter((s) => !ids.includes(s.ID as number)))
        try {
            const res = await Post<null, { ids: number[] }>("sales/bulk-delete", { ids })
            if (res.status >= 400) {
                setError(res.msg)
                setSales(prevSales)
            } else {
                await loadSales()
                await loadStats()
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : "Failed to delete sales")
            setSales(prevSales)
        } finally {
            setSelectedItems([])
        }
    }

    const totalPages = Math.max(1, Math.ceil(totalSales / PAGE_SIZE))

    const chartData = (stats?.daily ?? []).map((d) => ({
        name: new Date(d.date).toLocaleDateString(undefined, { weekday: "short" }),
        date: d.date,
        sales: d.sales,
    }))

    const overrides: Partial<Record<keyof Sale, ColumnOverride<Sale>>> = {
        username: {
            label: "Voucher code",
            render: (v) => <TextCrop text={String(v)} maxWidth="max-w-[140px]" />
        },
        channel: {
            label: "Channel",
            render: (v) => <span className="text-text/70">{String(v || "—")}</span>
        },
        package: {
            label: "Package",
            render: (_v, row) => <span className="font-medium">{row.package?.name ?? "—"}</span>
        },
        payer: {
            label: "Payer",
            render: (v) => <TextCrop text={String(v || "—")} maxWidth="max-w-[130px]" />
        },
        payerName: {
            label: "Payer Name",
            render: (v) => <TextCrop text={String(v || "—")} maxWidth="max-w-[180px]" />
        },
        CreatedAt: { label: "Created On" },
        soldAt: {
            label: "Sold at",
            render: (v) => <span className="flex min-w-max items-center gap-1"><CalendarIcon />{formatDateTime(v, "date")}</span>
        }
    }

    const detailRows: { label: string; value: React.ReactNode; className?: string }[] = viewingItem
        ? [
            { label: "Voucher Code", value: viewingItem.username, className: "font-mono font-medium break-all" },
            { label: "Package", value: viewingItem.package?.name ?? "—", className: "font-semibold" },
            { label: "Gateway Channel", value: viewingItem.channel || "—" },
            { label: "Payer Phone", value: viewingItem.payer || "N/A (Free allocation)", className: "font-mono break-all" },
            { label: "Payer Name", value: viewingItem.payerName || "N/A" },
            { label: "Status", value: viewingItem.status },
            { label: "Sold On", value: formatDateTime(viewingItem.soldAt ?? viewingItem.CreatedAt) },
        ]
        : []

    return (
        <div className="flex flex-col gap-4 sm:gap-6 w-full pb-10 min-w-0">
            {error && (
                <div className="rounded bg-danger/10 text-danger text-sm px-4 py-3 flex items-center justify-between gap-3">
                    <span className="min-w-0 break-words">{error}</span>
                    <button type="button" onClick={() => setError(null)} className="text-danger/60 shrink-0">dismiss</button>
                </div>
            )}

            {/* Stat cards: stacked on mobile, 2 cols on sm, 3 cols on lg */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 [&>*]:min-w-0 [&>*]:w-full">
                <StatCard icon={<Ticket size={18} weight="fill" />} label="Total Sales" title={String(stats?.totalSales ?? totalSales)} caption="Vouchers distributed" />
                <StatCard
                    icon={<CurrencyDollar size={18} weight="fill" />}
                    label="Estimated Revenue"
                    title={formatRevenue(stats?.revenue)}
                    caption={stats && stats.unpricedSales > 0 ? `${stats.unpricedSales} sale(s) excluded — package missing` : "From paid packages"}
                />
                <StatCard icon={<Gift size={18} weight="fill" />} label="Free Allocations" title={String(stats?.freeSales ?? 0)} caption="Zero-cost vouchers" />
            </div>

            {/* Chart: fixed-height wrapper so ResponsiveContainer can resolve 100% height */}
            <div className="rounded-lg border border-text/10 p-3 sm:p-4 text-text">
                <h3 className="text-sm text-text/60 mb-4">Sales Performance (7d)</h3>
                <div className="h-[240px] sm:h-[320px] lg:h-[40vh] lg:min-h-[320px] w-full">
                    {chartData.length === 0 ? (
                        <div className="h-full flex items-center justify-center text-sm text-text/40">No sales data yet</div>
                    ) : (
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={chartData} margin={{ top: 20, right: 8, left: 0, bottom: 8 }}>
                                <XAxis
                                    dataKey="name"
                                    axisLine={false}
                                    tickLine={false}
                                    tick={{ fontSize: 12, className: "fill-text/60" }}
                                />
                                <YAxis
                                    axisLine={false}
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
                                <Bar dataKey="sales" fill="currentColor" fillOpacity={0.7} radius={[4, 4, 0, 0]}>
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
            <div className="py-2 border-b border-text/10">
                {selectedItems.length > 0 ? (
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between w-full gap-3 bg-pale p-4 rounded-lg">
                        <span className="text-sm font-medium">{selectedItems.length} row(s) selected</span>
                        <div className="flex gap-3">
                            <button type="button" onClick={() => setSelectedItems([])} className="flex-1 sm:flex-none h-11 px-5 rounded border border-text/10 hover:bg-black/10">Cancel</button>
                            <button type="button" onClick={deleteSelected} className="flex-1 sm:flex-none flex items-center justify-center gap-2 h-11 px-5 rounded bg-danger text-paper">
                                <TrashIcon size={16} weight="fill" /> Delete selected
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between w-full gap-3">
                        <input
                            className="bg-pale rounded h-12 px-4 text-sm outline-none w-full lg:max-w-sm"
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
                                onClick={() => exportToCSV(sales, "sales.csv")}
                                className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 h-12 border border-text/10 rounded text-sm hover:bg-pale"
                            >
                                <DownloadSimple /> Export
                            </button>
                            <button
                                type="button"
                                onClick={() => setSaleModalOpen(true)}
                                className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 h-12 bg-primary text-paper rounded text-sm font-medium"
                            >
                                <PlusIcon /> New Sale
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {loading && <div className="flex flex-col gap-2"><Skeleton className="h-10" /><Skeleton className="h-10" /><Skeleton className="h-10" /></div>}

            {/* Horizontal scroll on narrow screens so table columns don't crush */}
            <div className="w-full max-w-full overflow-x-auto">
                <Table
                    pagination={{ currentPage: page, totalPages, onPageChange: setPage, pageSize: PAGE_SIZE, totalRows: totalSales }}
                    data={sales}
                    overrides={overrides}
                    excludeColumns={["codeLength", "userId", "agentId", "packageId", "isVoucher", "status", "firstLogin", "routerId", "provisionedAt", "firstLoginAt", "expiresAt", "note", "useCase", "format", "user", "agent", "provisioned"] as unknown as (keyof Sale)[]}
                    onSelectionChange={setSelectedItems}
                    renderRowActions={(sale) => (
                        <RowActionsMenu onDetails={() => setViewingItem(sale)} />
                    )}
                />
            </div>

            <SaleFormModal
                open={saleModalOpen}
                onClose={() => setSaleModalOpen(false)}
                onSubmit={createSale}
                submitting={submitting}
            />

            <Modal open={!!viewingItem} position="right" onClose={() => setViewingItem(null)}>
                <div className="flex flex-col gap-6 p-2 w-full max-w-full">
                    <div>
                        <h2 className="text-lg font-semibold">Sale Record Details</h2>
                        <p className="text-sm text-text/60">Voucher distribution audit</p>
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
                        <button type="button" onClick={() => setViewingItem(null)} className="flex-1 h-11 rounded border border-text/10 hover:bg-pale font-medium">
                            Close
                        </button>
                        <button type="button" onClick={() => printReceipt("Sale Receipt", viewingItem)} className="flex-1 h-11 rounded border border-text/10 hover:bg-pale font-medium">
                            Print Receipt
                        </button>
                    </div>
                </div>
            </Modal>
        </div>
    )
}