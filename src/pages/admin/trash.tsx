import {
    DownloadSimple,
    Receipt,
    CurrencyDollar,
    ShoppingBag,
    TrashIcon,
    PlusIcon,
} from "@phosphor-icons/react"
import { useEffect, useState } from "react"
import Table, { ColumnOverride, RowActionsMenu, TextCrop } from "../../components/Table"
import DatePicker from "../../components/DatePicker"
import Modal from "../../components/Modal"
import { Base } from "../../components/core"
import StatCard from "../../components/StatCard"
import { Get, Post } from "../../api/index"
import {
    ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip
} from "recharts"
import SaleFormModal, { SaleFormValues } from "../../forms/sale"

export interface Sale extends Base {
    username: string
    status: "PROVISIONED" | "USED" | "EXPIRED"
    packageId: number | null
    package?: { id: number; name: string; price: { value: number; currency: string } } | null
    channel: string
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

interface DailySales {
    date: string
    sales: number
}

interface SaleStats {
    totalSales: number
    revenue: { currency: string; total: number }[]
    daily: DailySales[]
}

const PAGE_SIZE = 10

const chartTooltipStyle = {
    contentStyle: { background: "transparent", border: "none", padding: 0 },
    wrapperStyle: { maxWidth: "min(90vw, 280px)", whiteSpace: "normal" },
    wrapperClassName: "!bg-pale !text-text !border !border-text/10 !rounded-lg !text-xs !px-3 !py-2 !shadow-lg !max-w-[min(90vw,280px)]",
}

const formatRevenue = (revenue: { currency: string; total: number }[] | undefined) => {
    if (!revenue || revenue.length === 0) return "--"
    return revenue.map(r => `${r.currency} ${r.total.toLocaleString()}`).join(" · ")
}

export default function SalesTrash() {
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
            const columns: FilterColumn[] = []
            if (startDate) columns.push({ column: "sold_at", operator: ">=", value: startDate })
            if (endDate) columns.push({ column: "sold_at", operator: "<=", value: endDate })
            const body: APIRequest = {
                pagination: { limit: PAGE_SIZE, page, total: 0 },
                columns,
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
    useEffect(() => { loadStats() }, [])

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
        const ids = selectedItems.map(s => s.ID) as number[]
        const prevSales = sales
        setSales(prev => prev.filter(s => !ids.includes(s.ID as number)))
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

    const chartData = (stats?.daily ?? []).map(d => ({
        name: new Date(d.date).toLocaleDateString(undefined, { weekday: "short" }),
        sales: d.sales,
    }))

    const overrides: Partial<Record<keyof Sale, ColumnOverride<Sale>>> = {
        username: {
            label: "Voucher code",
            render: (v) => <TextCrop text={String(v)} maxWidth="max-w-[140px]" />
        },
        channel: {
            label: "Channel",
            render: (v) => <span className="text-text/70">{String(v || "--")}</span>
        },
        package: {
            label: "Package",
            render: (_v, row) => <span className="font-medium">{row.package?.name ?? "--"}</span>
        },
        payer: {
            label: "Payer",
            render: (v) => <TextCrop text={String(v || "--")} maxWidth="max-w-[130px]" />
        },
        payerName: {
            label: "Payer Name",
            render: (v) => <TextCrop text={String(v || "--")} maxWidth="max-w-[180px]" />
        },
        CreatedAt: { label: "Created On" },
        soldAt: {
            label: "Sold At",
            render: (v) => <span>{v ? String(v) : "--"}</span>
        },
    }

    return (
        <div className="flex flex-col gap-6 w-full pb-10">
            {error && (
                <div className="rounded bg-danger/10 text-danger text-sm px-4 py-3 flex items-center justify-between">
                    <span>{error}</span>
                    <button type="button" onClick={() => setError(null)} className="text-danger/60">dismiss</button>
                </div>
            )}

            <div className="flex flex-wrap gap-3">
                <StatCard icon={<ShoppingBag size={18} weight="fill" />} label="Total Sales" title={String(stats?.totalSales ?? totalSales)} caption="Vouchers distributed" />
                <StatCard icon={<CurrencyDollar size={18} weight="fill" />} label="Estimated Revenue" title={formatRevenue(stats?.revenue)} caption="From paid packages" />
                <StatCard icon={<Receipt size={18} weight="fill" />} label="Records" title={String(totalSales)} caption="Matching current filters" />
            </div>

            <div className="h-56 rounded-lg border border-text/10 p-4 text-text">
                <h3 className="text-sm text-text/60 mb-4">Sales Performance (7d)</h3>
                {chartData.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-sm text-text/40">No sales data yet</div>
                ) : (
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartData}>
                            <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "currentColor" }} />
                            <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "currentColor" }} allowDecimals={false} />
                            <Tooltip cursor={false} {...chartTooltipStyle} />
                            <Bar dataKey="sales" fill="currentColor" fillOpacity={0.7} radius={[4, 4, 0, 0]} />
                        </BarChart>
                    </ResponsiveContainer>
                )}
            </div>

            <div className="py-2 flex gap-3 border-b border-text/10">
                {selectedItems.length > 0 ? (
                    <div className="flex items-center justify-between w-full gap-3 bg-pale p-4 rounded-lg">
                        <span className="text-sm font-medium">{selectedItems.length} row(s) selected</span>
                        <div className="flex gap-3">
                            <button type="button" onClick={() => setSelectedItems([])} className="h-11 px-5 rounded border border-text/10 hover:bg-pale">Cancel</button>
                            <button type="button" onClick={deleteSelected} className="flex items-center gap-2 h-11 px-5 rounded bg-danger text-paper">
                                <TrashIcon size={16} weight="fill" /> Delete selected
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className="flex items-center justify-between w-full gap-3 flex-wrap">
                        <div className="flex items-center gap-3 flex-1 min-w-[300px]">
                            <input
                                className="bg-pale rounded h-12 p-4 text-sm outline-none flex-1 max-w-sm"
                                placeholder="Search by code, phone, name, channel..."
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                            />
                        </div>
                        <div className="flex items-center gap-3">
                            <DatePicker start={startDate} setStart={setStartDate} end={endDate} setEnd={setEndDate} />
                            <button className="flex items-center gap-2 px-5 h-12 border border-text/10 rounded text-sm hover:bg-pale">
                                <DownloadSimple /> Export
                            </button>
                            <button
                                type="button"
                                onClick={() => setSaleModalOpen(true)}
                                className="flex items-center gap-2 px-5 h-12 bg-primary text-paper rounded text-sm font-medium"
                            >
                                <PlusIcon /> New Sale
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {loading && <p className="text-sm text-text/40">Loading records...</p>}

            <Table
                pagination={{ currentPage: page, totalPages, onPageChange: setPage, pageSize: PAGE_SIZE, totalRows: totalSales }}
                data={sales}
                overrides={overrides}
                onSelectionChange={setSelectedItems}
                renderRowActions={(sale) => (
                    <RowActionsMenu onDetails={() => setViewingItem(sale)} />
                )}
            />

            <SaleFormModal
                open={saleModalOpen}
                onClose={() => setSaleModalOpen(false)}
                onSubmit={createSale}
                submitting={submitting}
            />

            <Modal open={!!viewingItem} position="right" onClose={() => setViewingItem(null)}>
                <div className="flex flex-col gap-6 p-2">
                    <div>
                        <h2 className="text-lg font-semibold">Sale Record Details</h2>
                        <p className="text-sm text-text/60">Voucher distribution audit</p>
                    </div>
                    {viewingItem && (
                        <div className="flex flex-col gap-4 text-sm">
                            <div className="bg-pale p-3 rounded-lg flex flex-col gap-1">
                                <span className="text-xs text-text/50">Voucher Code</span>
                                <span className="font-mono font-medium">{viewingItem.username}</span>
                            </div>
                            <div className="bg-pale p-3 rounded-lg flex flex-col gap-1">
                                <span className="text-xs text-text/50">Package</span>
                                <span className="font-semibold">{viewingItem.package?.name ?? "--"}</span>
                            </div>
                            <div className="bg-pale p-3 rounded-lg flex flex-col gap-1">
                                <span className="text-xs text-text/50">Gateway Channel</span>
                                <span>{viewingItem.channel || "--"}</span>
                            </div>
                            <div className="bg-pale p-3 rounded-lg flex flex-col gap-1">
                                <span className="text-xs text-text/50">Payer Phone</span>
                                <span className="font-mono">{viewingItem.payer || "N/A (Free allocation)"}</span>
                            </div>
                            <div className="bg-pale p-3 rounded-lg flex flex-col gap-1">
                                <span className="text-xs text-text/50">Payer Name</span>
                                <span>{viewingItem.payerName || "N/A"}</span>
                            </div>
                            <div className="bg-pale p-3 rounded-lg flex flex-col gap-1">
                                <span className="text-xs text-text/50">Sold On</span>
                                <span>{viewingItem.soldAt ?? viewingItem.CreatedAt}</span>
                            </div>
                        </div>
                    )}
                    <div className="pt-4">
                        <button type="button" onClick={() => setViewingItem(null)} className="w-full h-11 rounded border border-text/10 hover:bg-pale font-medium">
                            Close
                        </button>
                    </div>
                </div>
            </Modal>
        </div>
    )
}
