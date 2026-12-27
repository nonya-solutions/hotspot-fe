import { useLive } from "../../live/stream"
import {
    PlusIcon,
    TrashIcon,
    DownloadSimple,
    Ticket,
    CheckCircle,
    XCircle,
    ProhibitIcon,
    ArrowCounterClockwiseIcon,
} from "@phosphor-icons/react"
import { useEffect, useState } from "react"
import Table, { ColumnOverride, CornerRibbon, type RibbonSpec, RowActionsMenu } from "../../components/Table"
import DatePicker from "../../components/DatePicker"
import VoucherFormModal, { VoucherFormValues } from "../../forms/voucher"
import { Base } from "../../components/core"
import StatCard from "../../components/StatCard"
import { channelLabel } from "../../utils/channel"
import { Get, Post, Put, DeleteReq } from "../../api/index"
import {
    ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip,
    PieChart, Pie, Cell
} from "recharts"
import VoucherPreviewModal from "../../components/VoucherPreviewModal"
import { VoucherPdfMeta } from "../../components/VoucherPdfDocument"
import Modal from "../../components/Modal"
import Dropdown from "../../components/Dropdown"
import { notifyError, notifySuccess, pretty } from "../../utils/notify"
import { SkeletonList, SkeletonChart } from "../../components/Skeleton"

// --- Entity Type ---
export interface Voucher extends Base {
    username: string
    packageId: number
    package: string
    status: "PROVISIONED" | "USED" | "EXPIRED"
    firstLogin: string
    expiresOn: string
    packagePrice?: string
    packageDuration?: string
    /** Data allowance, e.g. "1GB" (blank = unlimited). */
    packageData?: string
    useCase: string
    note: string
    format: string
    codeLength: number
    agentId: number | null
    agentName?: string
    /** Deactivated: the code does not work and its user was logged out. */
    disabled?: boolean
    channel?: string
    payer?: string
    payerName?: string
    macAddress?: string
    deviceName?: string
}

// --- Shared request/response envelope (from `base` package) ---
interface PaginationControls {
    limit: number
    page: number
    total: number
}

interface FilterColumn {
    column: string
    operator: string
    value: unknown
}

interface APIRequest {
    pagination: PaginationControls
    columns: FilterColumn[]
    search: string
}

interface VoucherListResponse {
    vouchers: Voucher[]
}

interface VoucherDayCount {
    day: string
    date: string
    created: number
}

interface VoucherCounts {
    total: number
    unused: number
    used: number
    expired: number
    onRouter: number
    pendingSync: number
}

interface VoucherStatsResponse {
    stats: VoucherDayCount[]
    counts: VoucherCounts
}

interface VoucherBatch {
    note: string
    count: number
    createdAt: string
}

interface VoucherBatchesResponse {
    batches: VoucherBatch[]
}

const PAGE_SIZE = 10

// --- Tabs -> server-side filter columns ---
// "All" sends no extra filter. Everything else maps to a FilterColumn sent
// alongside pagination/search on every list request.
const TABS = ["All", "System Generated", "Not Used", "Expired"] as const
type Tab = typeof TABS[number]

const tabToFilters = (tab: Tab): FilterColumn[] => {
    switch (tab) {
        case "System Generated":
            return [{ column: "agent_id", operator: "is_null", value: null }]
        case "Not Used":
            return [{ column: "status", operator: "=", value: "PROVISIONED" }]
        case "Expired":
            return [{ column: "status", operator: "=", value: "EXPIRED" }]
        default:
            return []
    }
}

// --- Shared Chart Constants ---
// Unused, Used, Expired: the same colours as the status pills.
const PIE_COLORS = ["#0ea5e9", "var(--color-primary)", "#f59e0b"]
const chartTooltipStyle = {
    contentStyle: { background: "transparent", border: "none", padding: 0 },
    wrapperStyle: { maxWidth: "min(90vw, 280px)", whiteSpace: "normal" },
    wrapperClassName: "!bg-overlay !border-0 !ring-1 !ring-text/10 !text-text !rounded-lg !text-xs !px-3 !py-2 !shadow-md !max-w-[min(90vw,280px)]",
}

// Each voucher state has its own colour, shared with the status chart.
const STATUS_STYLE: Record<string, { label: string; cls: string; dot: string }> = {
    PROVISIONED: { label: "Unused", cls: "bg-sky-500/10 text-sky-500", dot: "bg-sky-500" },
    USED: { label: "Used", cls: "bg-primary/10 text-primary", dot: "bg-primary" },
    EXPIRED: { label: "Expired", cls: "bg-amber-500/10 text-amber-500", dot: "bg-amber-500" },
    DEACTIVATED: { label: "Deactivated", cls: "bg-danger/10 text-danger", dot: "bg-danger" },
}

const StatusPill = ({ status, disabled }: { status: string; disabled?: boolean }) => {
    const st = STATUS_STYLE[disabled ? "DEACTIVATED" : status.toUpperCase()] ?? { label: status, cls: "bg-text/[0.06] text-text", dot: "bg-text/40" }
    return (
        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium ${st.cls}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
            {st.label}
        </span>
    )
}

// Every voucher wears a corner ribbon with its state, in the same hues as
// the status pills (a shade deeper, so white text reads on the band).
const RIBBON: Record<string, RibbonSpec> = {
    PROVISIONED: { label: "Unused", className: "bg-sky-600 text-white" },
    USED: { label: "In use", className: "bg-primary text-white" },
    EXPIRED: { label: "Expired", className: "bg-amber-600 text-white" },
    DEACTIVATED: { label: "Disabled", className: "bg-red-700 text-white" },
}

const voucherRibbon = (v: { status: string; disabled?: boolean }) =>
    RIBBON[v.disabled ? "DEACTIVATED" : String(v.status).toUpperCase()] ?? null

// One label/value row inside the voucher details modal. `mono` renders the
// value in a monospace font — used for the voucher code/username, which is
// the one field where character-for-character legibility matters.
const DetailRow = ({ label, value, mono = false }: { label: string; value: React.ReactNode; mono?: boolean }) => (
    <div className="flex items-start justify-between gap-2 py-3 last:border-b-0">
        <span className="text-sm text-text/50 shrink-0">{label}</span>
        <span className={`text-sm text-right break-words min-w-0 ${mono ? "font-mono" : ""}`}>{value}</span>
    </div>
)

export default function Vouchers() {
    const [vouchers, setVouchers] = useState<Voucher[]>([])
    const [totalVouchers, setTotalVouchers] = useState(0)
    const [loading, setLoading] = useState(true)
    const [submitting, setSubmitting] = useState(false)

    const [search, setSearch] = useState("")
    const [debouncedSearch, setDebouncedSearch] = useState("")
    const [page, setPage] = useState(1)
    const [startDate, setStartDate] = useState("")
    const [endDate, setEndDate] = useState("")

    const [modalOpen, setModalOpen] = useState(false)
    const [editingVoucher, setEditingVoucher] = useState<Voucher | null>(null)
    const [selectedVouchers, setSelectedVouchers] = useState<Voucher[]>([])
    const [activeTab, setActiveTab] = useState<Tab>("All")

    const [chartData, setChartData] = useState<VoucherDayCount[]>([])
    const [counts, setCounts] = useState<VoucherCounts | null>(null)

    // The voucher currently shown in the read-only "Details" modal, opened
    // via RowActionsMenu's onDetails. Separate from editingVoucher, which
    // drives the edit form modal — details is read-only and has no form
    // state of its own.
    const [detailsVoucher, setDetailsVoucher] = useState<Voucher | null>(null)

    // Holds whatever batch of vouchers should currently be shown in
    // VoucherPreviewModal — either a batch just generated (via the create
    // form) or an existing batch pulled up via "Download by Note". Either
    // path only needs `vouchers` + `meta`; a freshly-generated batch used
    // to carry the raw form values instead of `meta` directly, but since
    // every field VoucherPdfMeta needs is already present on each created
    // Voucher, building `meta` from the vouchers themselves works for
    // both cases uniformly.
    const [previewBatch, setPreviewBatch] = useState<{ vouchers: Voucher[]; meta: VoucherPdfMeta } | null>(null)

    // "Download by Note" modal: a select-a-batch step (Dropdown +
    // Modal), then confirming opens VoucherPreviewModal for that batch.
    const [noteModalOpen, setNoteModalOpen] = useState(false)
    const [selectedNote, setSelectedNote] = useState("")
    const [batches, setBatches] = useState<VoucherBatch[]>([])
    const [batchesLoading, setBatchesLoading] = useState(false)
    const [loadingBatch, setLoadingBatch] = useState(false)

    const metaFromVouchers = (vouchers: Voucher[]): VoucherPdfMeta => {
        const first = vouchers[0]
        return {
            packageName: first?.package ?? "",
            packagePrice: first?.packagePrice || "",
            useCase: first?.useCase ?? "",
            format: first?.format ?? "",
            codeLength: first?.codeLength ?? 0,
            note: first?.note ?? "",
            generatedAt: new Date().toLocaleString(),
        }
    }

    const loadBatches = async () => {
        setBatchesLoading(true)
        try {
            const res = await Get<VoucherBatchesResponse>("vouchers/batches")
            if (res.status >= 400) {
            } else {
                setBatches(res.data.batches ?? [])
            }
        } catch {
            // already shown as a toast by the API client
        } finally {
            setBatchesLoading(false)
        }
    }

    const openNoteModal = () => {
        setSelectedNote("")
        setNoteModalOpen(true)
        loadBatches()
    }

    // Confirms the currently-selected note: fetches its vouchers and opens
    // VoucherPreviewModal. Left as an explicit step (rather than
    // fetching on every Dropdown change) so picking through options
    // doesn't fire a request per keystroke/click.
    const confirmNoteSelection = async () => {
        if (!selectedNote) return

        setLoadingBatch(true)
        try {
            const res = await Get<VoucherListResponse>(`vouchers/batches/${encodeURIComponent(selectedNote)}`)
            if (res.status >= 400) {
                return
            }
            const batchVouchers = res.data.vouchers ?? []
            if (batchVouchers.length === 0) {
                notifyError("No vouchers found for this note")
                return
            }
            setPreviewBatch({ vouchers: batchVouchers, meta: metaFromVouchers(batchVouchers) })
            setNoteModalOpen(false)
        } catch {
            // already shown as a toast by the API client
        } finally {
            setLoadingBatch(false)
        }
    }

    // Debounce free-text search before it triggers a server round-trip.
    useEffect(() => {
        const handle = setTimeout(() => setDebouncedSearch(search), 350)
        return () => clearTimeout(handle)
    }, [search])

    // Reset to page 1 whenever the filter shape changes, so we never end up
    // requesting a page that no longer exists under the new filter/search.
    useEffect(() => {
        setPage(1)
    }, [activeTab, debouncedSearch, startDate, endDate])

    // quiet: live refreshes reload in place, without the loading state.
    const loadVouchers = async (quiet = false) => {
        if (!quiet) setLoading(true)
        try {
            const body: APIRequest = {
                pagination: { limit: PAGE_SIZE, page, total: 0 },
                columns: (() => {
                    const cols: FilterColumn[] = [...tabToFilters(activeTab)]
                    if (startDate) cols.push({ column: "created_at", operator: ">=", value: startDate })
                    if (endDate) cols.push({ column: "created_at", operator: "<=", value: endDate })
                    return cols
                })(),
                search: debouncedSearch,
            }

            const res = await Post<VoucherListResponse, APIRequest>("vouchers/list", body)
            if (res.status < 400) {
                setVouchers(res.data.vouchers ?? [])
                setTotalVouchers(res.pagination?.total ?? 0)
            }
        } catch {
            // already shown as a toast by the API client
        } finally {
            setLoading(false)
        }
    }

    // Live: patches apply in place; anything bigger reloads only the page
    // on screen (and the counters).
    useLive(["voucher"], ev => {
        const ids: number[] = ev.data?.ids ?? []
        if (ev.action === "updated" && ids.length && ev.data?.patch) {
            setVouchers(prev => prev.map(v => (v.ID !== undefined && ids.includes(v.ID) ? { ...v, ...ev.data.patch } : v)))
            return
        }
        if (ev.action === "deleted" && ids.length) {
            setVouchers(prev => prev.filter(v => v.ID === undefined || !ids.includes(v.ID)))
        }
        loadVouchers(true)
        loadStats()
    })

    const loadStats = async () => {
        try {
            const res = await Get<VoucherStatsResponse>("vouchers/stats")
            if (res.status >= 400) {
                // Surfaced via console rather than the error banner: the
                // chart is supplementary and shouldn't block the page, but
                // a silent failure here is indistinguishable from "no
                // vouchers this week" — which is exactly the bug we're
                // debugging. Check this if the chart is empty.
                console.warn("vouchers/stats failed:", res.status, res.msg)
                return
            }
            setChartData(res.data.stats ?? [])
            setCounts(res.data.counts ?? null)
        } catch (err) {
            console.warn("vouchers/stats request failed:", err)
        }
    }

    useEffect(() => {
        loadVouchers()
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [page, activeTab, debouncedSearch, startDate, endDate])

    useEffect(() => {
        loadStats()
    }, [])

    const handleSubmit = async (values: VoucherFormValues) => {
        setSubmitting(true)
        try {
            if (editingVoucher) {
                const res = await Put<Voucher, VoucherFormValues>(`vouchers/${editingVoucher.ID}`, values)
                if (res.status >= 400) {
                    return
                } else {
                    notifySuccess(pretty(res.msg))
                }
                setVouchers(prev => prev.map(v => (v.ID === editingVoucher.ID ? res.data : v)))
                setModalOpen(false)
            } else {
                // Create can return either a single voucher (qty 1) or a
                // list under `vouchers` (qty > 1) — normalize to a list so
                // the preview modal always has an array to render.
                const res = await Post<Voucher | VoucherListResponse, VoucherFormValues>("vouchers", values)
                if (res.status >= 400) {
                    return
                } else {
                    notifySuccess(pretty(res.msg))
                }
                const created: Voucher[] = "vouchers" in res.data ? res.data.vouchers : [res.data]
                setModalOpen(false)
                setPreviewBatch({ vouchers: created, meta: metaFromVouchers(created) })

                // Re-fetch rather than splice locally: the current page's
                // correct contents (and total count) now depend on the
                // server, especially once a new batch pushes items onto
                // page 1 and bumps everything else down.
                await loadVouchers()
                await loadStats()
            }
        } catch {
            // already shown as a toast by the API client
        } finally {
            setSubmitting(false)
        }
    }

    const deleteVoucher = async (voucher: Voucher) => {
        const prevVouchers = vouchers
        setVouchers(prev => prev.filter(v => v.ID !== voucher.ID))
        try {
            const res = await DeleteReq<null>(`vouchers/${voucher.ID}`)
            if (res.status >= 400) {
                setVouchers(prevVouchers)
            } else {
                notifySuccess(pretty(res.msg))
                await loadVouchers()
            }
        } catch {
            setVouchers(prevVouchers)
        }
    }

    // Deactivate logs the voucher's user out at once and blocks the code;
    // reactivate makes it work again with whatever time/data is left.
    const setActive = async (maybeIds: (number | undefined)[], active: boolean) => {
        const ids = maybeIds.filter((id): id is number => typeof id === "number")
        if (!ids.length) return
        const prevVouchers = vouchers
        setVouchers(prev => prev.map(v => v.ID !== undefined && ids.includes(v.ID) ? { ...v, disabled: !active } : v))
        try {
            const verb = active ? "reactivate" : "deactivate"
            const res = ids.length === 1
                ? await Post<null, Record<string, never>>(`vouchers/${ids[0]}/${verb}`, {})
                : await Post<null, { ids: number[] }>(`vouchers/bulk-${verb}`, { ids })
            if (res.status >= 400) {
                setVouchers(prevVouchers)
                notifyError(pretty(res.msg))
            } else {
                notifySuccess(pretty(res.msg))
            }
        } catch {
            setVouchers(prevVouchers)
        }
    }

    const deleteSelected = async () => {
        const ids = selectedVouchers.map(v => v.ID)
        const prevVouchers = vouchers
        setVouchers(prev => prev.filter(v => v.ID === undefined || !ids.includes(v.ID)))
        try {
            const res = await Post<null, { ids: number[] }>("vouchers/bulk-delete", { ids: ids as number[] })
            if (res.status >= 400) {
                setVouchers(prevVouchers)
            } else {
                notifySuccess(pretty(res.msg))
                await loadVouchers()
            }
        } catch {
            setVouchers(prevVouchers)
        } finally {
            setSelectedVouchers([])
        }
    }

    // Totals come from GET /vouchers/stats (all pages, selected router).
    const stats = {
        total: counts?.total ?? totalVouchers,
        unused: counts?.unused ?? 0,
        used: counts?.used ?? 0,
        expired: counts?.expired ?? 0,
        onRouter: counts?.onRouter ?? 0,
        pendingSync: counts?.pendingSync ?? 0,
    }

    const pieData = [
        { name: "Unused", value: stats.unused },
        { name: "Used", value: stats.used },
        { name: "Expired", value: stats.expired },
    ]

    const barData = chartData.map(point => ({ name: point.day, created: point.created }))

    const totalPages = Math.max(1, Math.ceil(totalVouchers / PAGE_SIZE))

    const overrides: Partial<Record<keyof Voucher, ColumnOverride<Voucher>>> = {
        username: {
            label: "Voucher",
            render: (v) => <span className="font-mono text-sm">{String(v)}</span>
        },
        package: {
            label: "Package",
            render: (v, row) => (
                <span className="flex flex-col">
                    <span className="font-medium">{String(v || "—")}</span>
                    {row.packageDuration && <span className="text-xs text-text/40">{row.packageDuration}</span>}
                </span>
            )
        },
        status: {
            label: "Status",
            render: (v, row) => <StatusPill status={String(v)} disabled={row.disabled} />
        },
        firstLogin: {
            label: "First used",
            render: (v) => v ? <span className="whitespace-nowrap">{String(v)}</span> : <span className="text-text/40">Not yet</span>
        },
        expiresOn: {
            label: "Expires",
            render: (v) => v ? <span className="whitespace-nowrap">{String(v)}</span> : <span className="text-text/40">—</span>
        },
    }

    return (
        <div className="flex flex-col gap-6 w-full pb-10">

            <div className="flex flex-wrap gap-3">
                <StatCard loading={loading} icon={<Ticket size={18} weight="fill" />} to="/admin/sales" label="Total Vouchers" title={String(stats.total)} caption="All time generated" />
                <StatCard loading={loading} icon={<CheckCircle size={18} weight="fill" />} to="/admin/router" label="Unused" title={String(stats.unused)} caption={`${stats.onRouter} loaded on the router${stats.pendingSync ? ` · ${stats.pendingSync} syncing` : ""}`} />
                <StatCard loading={loading} icon={<XCircle size={18} weight="fill" />} to="/admin/support" label="Expired" title={String(stats.expired)} caption="Past expiry date" />
            </div>

            <div className="flex flex-col lg:flex-row gap-4  text-text">
                <div className="flex-1 rounded-xl p-4 bg-pale">
                    <h3 className="text-sm text-text/60 mb-4">Vouchers Generated (7d)</h3>
                    {loading ? <SkeletonChart height={200} /> : (
                        <ResponsiveContainer width={"100%"} height={200}>
                            <BarChart data={barData}>
                                <XAxis dataKey="name" axisLine={{ stroke: "currentColor", strokeOpacity: 0.2 }} tickLine={false} tick={{ fontSize: 12, fill: "currentColor" }} />
                                <YAxis axisLine={{ stroke: "currentColor", strokeOpacity: 0.2 }} tickLine={false} tick={{ fontSize: 12, fill: "currentColor" }} />
                                <Tooltip cursor={false} {...chartTooltipStyle} />
                                <Bar dataKey="created" fill="var(--chart-2)" maxBarSize={48} radius={[6, 6, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    )}
                </div>
                <div className="w-full lg:w-1/3 rounded-xl p-4 bg-pale">
                    <h3 className="text-sm text-text/60 mb-4">Status Breakdown</h3>
                    {loading ? <SkeletonChart height={200} /> : (
                        <ResponsiveContainer width="100%" height={200}>
                            <PieChart>
                                <Tooltip cursor={false} {...chartTooltipStyle} />
                                <Pie data={pieData} innerRadius={60} outerRadius={80} paddingAngle={2} dataKey="value" stroke="none">
                                    {pieData.map((_, index) => (
                                        <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                                    ))}
                                </Pie>
                            </PieChart>
                        </ResponsiveContainer>
                    )}
                </div>
            </div>

            <div className="flex gap-6 text-sm">
                {TABS.map(tab => (
                    <button
                        key={tab}
                        onClick={() => setActiveTab(tab)}
                        className={`pb-3 border-b-2 ${activeTab === tab ? "font-medium" : "text-text/60 hover:text-text"}`}
                    >
                        {tab}
                    </button>
                ))}
            </div>

            <div className="py-4 flex gap-3">
                {selectedVouchers.length > 0 ? (
                    <div className="flex items-center justify-between w-full gap-3 bg-pale p-4 rounded-lg">
                        <span className="text-sm font-medium">
                            {selectedVouchers.length} voucher{selectedVouchers.length > 1 ? "s" : ""} selected
                        </span>
                        <div className="flex gap-3">
                            <button type="button" onClick={() => setSelectedVouchers([])} className="h-11 px-5 rounded-lg text-text/70 hover:bg-text/5 bg-text/[0.04]">
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={() => { setActive(selectedVouchers.map(v => v.ID), false); setSelectedVouchers([]) }}
                                className="flex items-center gap-2 h-11 px-5 rounded-lg bg-text/[0.06] hover:bg-pale"
                            >
                                <ProhibitIcon size={16} />
                                Deactivate
                            </button>
                            <button
                                type="button"
                                onClick={() => { setActive(selectedVouchers.map(v => v.ID), true); setSelectedVouchers([]) }}
                                className="flex items-center gap-2 h-11 px-5 rounded-lg bg-text/[0.06] hover:bg-pale"
                            >
                                <ArrowCounterClockwiseIcon size={16} />
                                Reactivate
                            </button>
                            <button type="button" onClick={deleteSelected} className="flex items-center gap-2 h-11 px-5 rounded-lg bg-danger text-paper">
                                <TrashIcon size={16} weight="fill" />
                                Delete selected
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className="flex items-center justify-between w-full gap-3 flex-wrap">
                        <div className="flex items-center gap-3 flex-1 w-full sm:w-auto sm:min-w-[300px]">
                            <input
                                className="bg-field rounded-lg h-12 p-4 outline-none flex-1 w-full sm:max-w-sm"
                                placeholder="Search by username, note, ..."
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                            />

                        </div>

                        <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full sm:w-auto">
                            <DatePicker start={startDate} setStart={setStartDate} end={endDate} setEnd={setEndDate} />
                            <button type="button" onClick={() => { setEditingVoucher(null); setModalOpen(true) }} className="flex items-center gap-2 px-5 h-12 bg-primary text-paper rounded-lg  ">
                                <PlusIcon /> Generate
                            </button>
                            <button
                                type="button"
                                onClick={openNoteModal}
                                className="flex items-center gap-2 px-5 h-12 rounded-lg hover:bg-pale bg-text/[0.04]"
                            >
                                <DownloadSimple /> Download by Note
                            </button>
                        </div>
                    </div>
                )}
            </div>


            <Table
                loading={loading}
                pagination={{
                    currentPage: page,
                    totalPages,
                    onPageChange: setPage,
                    pageSize: PAGE_SIZE,
                    totalRows: totalVouchers,
                }}
                data={vouchers}
                overrides={overrides}
                onSelectionChange={setSelectedVouchers}
                ribbon={voucherRibbon}
                columns={["username", "package", "status", "firstLogin", "expiresOn"]}
                renderRowActions={voucher => (
                    <RowActionsMenu
                        onDetails={() => setDetailsVoucher(voucher)}
                        // onEdit={() => { setEditingVoucher(voucher); setModalOpen(true) }}
                        onDelete={() => deleteVoucher(voucher)}
                        actions={[voucher.disabled
                            ? { label: "Reactivate", icon: <ArrowCounterClockwiseIcon size={16} />, onClick: () => setActive([voucher.ID], true) }
                            : { label: "Deactivate", icon: <ProhibitIcon size={16} />, onClick: () => setActive([voucher.ID], false) }]}
                    />
                )}
            />

            <VoucherFormModal
                open={modalOpen}
                onClose={() => setModalOpen(false)}
                onSubmit={handleSubmit}
                initialValue={editingVoucher as unknown as (VoucherFormValues & Base) | null}
                submitting={submitting}
            />

            <Modal
                open={!!detailsVoucher}
                onClose={() => setDetailsVoucher(null)}
                position="right"
                className="w-full max-w-md"
                actions={
                    detailsVoucher ? (
                        <div className="flex gap-3 justify-end w-full">
                            <button type="button" onClick={() => setDetailsVoucher(null)} className="h-11 px-5 rounded-lg text-text/70 hover:bg-pale bg-text/[0.04]">
                                Close
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    const voucher = detailsVoucher
                                    setDetailsVoucher(null)
                                    setEditingVoucher(voucher)
                                    setModalOpen(true)
                                }}
                                className="h-11 px-5 rounded-lg bg-primary text-paper"
                            >
                                Edit
                            </button>
                        </div>
                    ) : undefined
                }
            >
                {detailsVoucher && (
                    <div className="flex flex-col gap-1 p-1">
                        <div className="relative overflow-hidden mb-2 flex items-center justify-between rounded-xl bg-pale p-4 pr-20">
                            {voucherRibbon(detailsVoucher) && <CornerRibbon {...voucherRibbon(detailsVoucher)!} />}
                            <div>
                                <h3 className="text-base font-medium font-mono">{detailsVoucher.username}</h3>
                                <p className="text-xs text-text/40 mt-1">Voucher details</p>
                            </div>
                            <StatusPill status={detailsVoucher.status} disabled={detailsVoucher.disabled} />
                        </div>

                        <DetailRow label="Package" value={detailsVoucher.package} />
                        {detailsVoucher.packagePrice && (
                            <DetailRow label="Price" value={detailsVoucher.packagePrice} />
                        )}
                        {detailsVoucher.packageDuration && <DetailRow label="Validity" value={detailsVoucher.packageDuration} />}
                        {detailsVoucher.note && <DetailRow label="Batch note" value={detailsVoucher.note} />}
                        {detailsVoucher.channel && <DetailRow label="Sold via" value={channelLabel(detailsVoucher.channel)} />}
                        {(detailsVoucher.payerName || detailsVoucher.payer) && (
                            <DetailRow label="Customer" value={[detailsVoucher.payerName, detailsVoucher.payer].filter(Boolean).join(" · ")} />
                        )}
                        <DetailRow label="First used" value={detailsVoucher.firstLogin || "Not yet"} />
                        {detailsVoucher.deviceName && <DetailRow label="Device" value={detailsVoucher.deviceName} />}
                        {detailsVoucher.macAddress && <DetailRow label="MAC address" value={<span className="font-mono">{detailsVoucher.macAddress}</span>} />}
                        <DetailRow label="Expires" value={detailsVoucher.expiresOn || "—"} />
                        {detailsVoucher.agentName && <DetailRow label="Agent" value={detailsVoucher.agentName} />}
                    </div>
                )}
            </Modal>

            <Modal
                open={noteModalOpen}
                onClose={() => setNoteModalOpen(false)}
                position="right"
                className="w-full max-w-md"
                actions={
                    <div className="flex gap-3 justify-end w-full">
                        <button type="button" onClick={() => setNoteModalOpen(false)} className="h-11 px-5 rounded-lg text-text/70 hover:bg-pale bg-text/[0.04]">
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={confirmNoteSelection}
                            disabled={!selectedNote || loadingBatch}
                            className="h-11 px-5 rounded-lg bg-primary text-paper disabled:opacity-50"
                        >
                            {loadingBatch ? "Loading…" : "View & Download"}
                        </button>
                    </div>
                }
            >
                <div className="flex flex-col gap-3 p-1">
                    <h3 className="text-sm font-medium">Download by Note</h3>

                    {batchesLoading && <SkeletonList rows={3} />}

                    {!batchesLoading && batches.length === 0 && (
                        <p className="text-sm text-text/40">No notes found.</p>
                    )}

                    {!batchesLoading && batches.length > 0 && (
                        <>
                            <Dropdown
                                label="Note"
                                value={selectedNote}
                                onChange={setSelectedNote}
                                options={batches.map(b => b.note)}
                                placeholder="Select a note"
                            />

                            {selectedNote && (() => {
                                const batch = batches.find(b => b.note === selectedNote)
                                return batch ? (
                                    <p className="text-xs text-text/40">
                                        {batch.count} voucher{batch.count > 1 ? "s" : ""} · last generated {batch.createdAt}
                                    </p>
                                ) : null
                            })()}
                        </>
                    )}

                </div>
            </Modal>

            {previewBatch && (
                <VoucherPreviewModal
                    open={!!previewBatch}
                    onClose={() => setPreviewBatch(null)}
                    vouchers={previewBatch.vouchers}
                    meta={previewBatch.meta}
                />
            )}
        </div>
    )
}