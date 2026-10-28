import {
    PlusIcon,
    TrashIcon,
    DownloadSimple,
    Ticket,
    CheckCircle,
    XCircle
} from "@phosphor-icons/react"
import { useEffect, useMemo, useState } from "react"
import Table, { ColumnOverride, RowActionsMenu } from "../../components/Table"
import DatePicker from "../../components/DatePicker"
import VoucherFormModal, { VoucherFormValues } from "../../forms/voucher"
import { Base } from "../../components/core"
import StatCard from "../../components/StatCard"
import { Get, Post, Put, DeleteReq } from "../../api/index"
import {
    ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip,
    PieChart, Pie, Cell
} from "recharts"
import VoucherPreviewModal from "../../components/VoucherPreviewModal"
import { VoucherPdfMeta } from "../../components/VoucherPdfDocument"
import Modal from "../../components/Modal"
import Dropdown from "../../components/Dropdown"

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
    useCase: string
    note: string
    format: string
    codeLength: number
    agentId: number | null
    agentName?: string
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

interface VoucherStatsResponse {
    stats: VoucherDayCount[]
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
const CHART_INK = "#1e8c78"
const PIE_COLORS_OPACITY = [0.8, 0.4, 0.2]
const chartTooltipStyle = {
    contentStyle: { background: "transparent", border: "none", padding: 0 },
    wrapperStyle: { maxWidth: "min(90vw, 280px)", whiteSpace: "normal" },
    wrapperClassName: "!bg-pale !text-text !border !border-text/10 !rounded-lg !text-xs !px-3 !py-2 !shadow-lg !max-w-[min(90vw,280px)]",
}

const StatusPill = ({ status }: { status: string }) => (
    <span className="inline-flex items-center px-3 py-1 rounded-full bg-paper text-text text-xs font-medium border border-text/10">
        {status}
    </span>
)

// One label/value row inside the voucher details modal. `mono` renders the
// value in a monospace font — used for the voucher code/username, which is
// the one field where character-for-character legibility matters.
const DetailRow = ({ label, value, mono = false }: { label: string; value: React.ReactNode; mono?: boolean }) => (
    <div className="flex items-start justify-between gap-2 py-3 border-b border-text/5 last:border-b-0">
        <span className="text-sm text-text/50 shrink-0">{label}</span>
        <span className={`text-sm text-right break-words min-w-0 ${mono ? "font-mono" : ""}`}>{value}</span>
    </div>
)

export default function Vouchers() {
    const [vouchers, setVouchers] = useState<Voucher[]>([])
    const [totalVouchers, setTotalVouchers] = useState(0)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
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
    const [batchesError, setBatchesError] = useState<string | null>(null)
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
        setBatchesError(null)
        try {
            const res = await Get<VoucherBatchesResponse>("vouchers/batches")
            if (res.status >= 400) {
                setBatchesError(res.msg)
            } else {
                setBatches(res.data.batches ?? [])
            }
        } catch (err) {
            setBatchesError(err instanceof Error ? err.message : "failed to load batches")
        } finally {
            setBatchesLoading(false)
        }
    }

    const openNoteModal = () => {
        setSelectedNote("")
        setBatchesError(null)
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
        setBatchesError(null)
        try {
            const res = await Get<VoucherListResponse>(`vouchers/batches/${encodeURIComponent(selectedNote)}`)
            if (res.status >= 400) {
                setBatchesError(res.msg)
                return
            }
            const batchVouchers = res.data.vouchers ?? []
            if (batchVouchers.length === 0) {
                setBatchesError("no vouchers found for this note")
                return
            }
            setPreviewBatch({ vouchers: batchVouchers, meta: metaFromVouchers(batchVouchers) })
            setNoteModalOpen(false)
        } catch (err) {
            setBatchesError(err instanceof Error ? err.message : "failed to load batch")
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

    const loadVouchers = async () => {
        setLoading(true)
        setError(null)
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
            if (res.status >= 400) {
                setError(res.msg)
            } else {
                setVouchers(res.data.vouchers ?? [])
                setTotalVouchers(res.pagination?.total ?? 0)
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : "failed to load vouchers")
        } finally {
            setLoading(false)
        }
    }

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
        setError(null)
        try {
            if (editingVoucher) {
                const res = await Put<Voucher, VoucherFormValues>(`vouchers/${editingVoucher.ID}`, values)
                if (res.status >= 400) {
                    setError(res.msg)
                    return
                }
                setVouchers(prev => prev.map(v => (v.ID === editingVoucher.ID ? res.data : v)))
                setModalOpen(false)
            } else {
                // Create can return either a single voucher (qty 1) or a
                // list under `vouchers` (qty > 1) — normalize to a list so
                // the preview modal always has an array to render.
                const res = await Post<Voucher | VoucherListResponse, VoucherFormValues>("vouchers", values)
                if (res.status >= 400) {
                    setError(res.msg)
                    return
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
        } catch (err) {
            setError(err instanceof Error ? err.message : "failed to save voucher")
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
                setError(res.msg)
                setVouchers(prevVouchers)
            } else {
                await loadVouchers()
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : "failed to delete voucher")
            setVouchers(prevVouchers)
        }
    }

    const deleteSelected = async () => {
        const ids = selectedVouchers.map(v => v.ID)
        const prevVouchers = vouchers
        setVouchers(prev => prev.filter(v => !ids.includes(v.ID)))
        try {
            const res = await Post<null, { ids: number[] }>("vouchers/bulk-delete", { ids: ids as number[] })
            if (res.status >= 400) {
                setError(res.msg)
                setVouchers(prevVouchers)
            } else {
                await loadVouchers()
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : "failed to delete vouchers")
            setVouchers(prevVouchers)
        } finally {
            setSelectedVouchers([])
        }
    }

    // Stats cards still reflect only the current page from the server,
    // since totals-by-status would need their own aggregate endpoint that
    // wasn't part of this change. Total Vouchers uses the real server-side
    // total (across all pages); Provisioned/Expired are current-page counts.
    // TODO: replace with a dedicated aggregate endpoint if page-scoped
    // provisioned/expired counts are misleading in the UI.
    const stats = useMemo(() => {
        const provisioned = vouchers.filter(v => v.status === "PROVISIONED").length
        const expired = vouchers.filter(v => v.status === "EXPIRED").length
        return { total: totalVouchers, provisioned, expired }
    }, [vouchers, totalVouchers])

    const pieData = [
        { name: "Provisioned", value: stats.provisioned },
        { name: "Expired", value: stats.expired },
        { name: "Used", value: Math.max(vouchers.length - stats.provisioned - stats.expired, 0) }
    ]

    const barData = chartData.map(point => ({ name: point.day, created: point.created }))

    const totalPages = Math.max(1, Math.ceil(totalVouchers / PAGE_SIZE))

    const overrides: Partial<Record<keyof Voucher, ColumnOverride<Voucher>>> = {
        packageDuration: {
            label: "duration"
        },
        username: {
            label: "Username",
            render: (v) => <span className="text-teal-500">{v}</span>
        },
        package: { label: "Package" },
        status: {
            label: "Status",
            render: (v) => <StatusPill status={String(v)} />
        },
        firstLogin: { label: "First Login" },
        expiresOn: {
            label: "Expires On",
            render: (v) => <span className="text-teal-500">{v}</span>
        },
        useCase: { label: "Use Case" },
        note: { label: "Note" },
    }

    return (
        <div className="flex flex-col gap-6 w-full pb-10">
            {error && (
                <div className="rounded bg-danger/10 text-danger text-sm px-4 py-3 flex items-center justify-between">
                    <span>{error}</span>
                    <button type="button" onClick={() => setError(null)} className="text-danger/60">
                        dismiss
                    </button>
                </div>
            )}

            <div className="flex flex-wrap gap-3">
                <StatCard icon={<Ticket size={18} weight="fill" />} label="Total Vouchers" title={String(stats.total)} caption="All time generated" />
                <StatCard icon={<CheckCircle size={18} weight="fill" />} label="Provisioned" title={String(stats.provisioned)} caption="Ready for use (this page)" />
                <StatCard icon={<XCircle size={18} weight="fill" />} label="Expired" title={String(stats.expired)} caption="Past expiry date (this page)" />
            </div>

            <div className="flex flex-col lg:flex-row gap-4  text-text">
                <div className="flex-1 rounded-lg border border-text/10 p-4">
                    <h3 className="text-sm text-text/60 mb-4">Vouchers Generated (7d)</h3>
                    <ResponsiveContainer width={"100%"} height={200}>
                        <BarChart data={barData}>
                            <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "currentColor" }} />
                            <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "currentColor" }} />
                            <Tooltip cursor={false} {...chartTooltipStyle} />
                            <Bar dataKey="created" fill={CHART_INK} fillOpacity={0.7} radius={[4, 4, 0, 0]} />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
                <div className="w-full lg:w-1/3 rounded-lg border border-text/10 p-4">
                    <h3 className="text-sm text-text/60 mb-4">Status Breakdown</h3>
                    <ResponsiveContainer width="100%" height={200}>
                        <PieChart>
                            <Tooltip cursor={false} {...chartTooltipStyle} />
                            <Pie data={pieData} innerRadius={60} outerRadius={80} paddingAngle={2} dataKey="value" stroke="none">
                                {pieData.map((_, index) => (
                                    <Cell key={`cell-${index}`} fill={CHART_INK} fillOpacity={PIE_COLORS_OPACITY[index % PIE_COLORS_OPACITY.length]} />
                                ))}
                            </Pie>
                        </PieChart>
                    </ResponsiveContainer>
                </div>
            </div>

            <div className="flex gap-6 border-b border-text/10 text-sm">
                {TABS.map(tab => (
                    <button
                        key={tab}
                        onClick={() => setActiveTab(tab)}
                        className={`pb-3 border-b-2 ${activeTab === tab ? "border-text font-medium" : "border-transparent text-text/60 hover:text-text"}`}
                    >
                        {tab}
                    </button>
                ))}
            </div>

            <div className="py-4 border-b flex gap-3 border-text/10">
                {selectedVouchers.length > 0 ? (
                    <div className="flex items-center justify-between w-full gap-3 bg-pale p-4 rounded-lg">
                        <span className="text-sm font-medium">
                            {selectedVouchers.length} voucher{selectedVouchers.length > 1 ? "s" : ""} selected
                        </span>
                        <div className="flex gap-3">
                            <button type="button" onClick={() => setSelectedVouchers([])} className="h-11 px-5 rounded border border-text/10 text-text/70 hover:bg-black/10">
                                Cancel
                            </button>
                            <button type="button" onClick={deleteSelected} className="flex items-center gap-2 h-11 px-5 rounded bg-danger text-paper">
                                <TrashIcon size={16} weight="fill" />
                                Delete selected
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className="flex items-center justify-between w-full gap-3 flex-wrap">
                        <div className="flex items-center gap-3 flex-1 min-w-[300px]">
                            <input
                                className="bg-pale rounded h-12 p-4  outline-none flex-1 max-w-sm"
                                placeholder="Search by username, note, ..."
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                            />

                        </div>

                        <div className="flex items-center gap-3">
                            <DatePicker start={startDate} setStart={setStartDate} end={endDate} setEnd={setEndDate} />
                            <button type="button" onClick={() => { setEditingVoucher(null); setModalOpen(true) }} className="flex items-center gap-2 px-5 h-12 bg-primary text-paper rounded  ">
                                <PlusIcon /> Generate
                            </button>
                            <button
                                type="button"
                                onClick={openNoteModal}
                                className="flex items-center gap-2 px-5 h-12 border border-text/10 rounded hover:bg-pale"
                            >
                                <DownloadSimple /> Download by Note
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {loading && <p className="text-sm text-text/40">Loading vouchers…</p>}

            <Table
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
                excludeColumns={["agentId", "agentName", "packagePrice", "note", "packageId", "format", "codeLength"]}
                renderRowActions={voucher => (
                    <RowActionsMenu
                        onDetails={() => setDetailsVoucher(voucher)}
                        // onEdit={() => { setEditingVoucher(voucher); setModalOpen(true) }}
                        onDelete={() => deleteVoucher(voucher)}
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
                            <button type="button" onClick={() => setDetailsVoucher(null)} className="h-11 px-5 rounded border border-text/10 text-text/70 hover:bg-pale">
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
                                className="h-11 px-5 rounded bg-primary text-paper"
                            >
                                Edit
                            </button>
                        </div>
                    ) : undefined
                }
            >
                {detailsVoucher && (
                    <div className="flex flex-col gap-1 p-1">
                        <div className="flex items-center justify-between pb-4 mb-2 border-b border-text/10">
                            <div>
                                <h3 className="text-base font-medium font-mono">{detailsVoucher.username}</h3>
                                <p className="text-xs text-text/40 mt-1">Voucher details</p>
                            </div>
                            <StatusPill status={detailsVoucher.status} />
                        </div>

                        <DetailRow label="Package" value={detailsVoucher.package} />
                        {detailsVoucher.packagePrice && (
                            <DetailRow label="Price" value={detailsVoucher.packagePrice} />
                        )}
                        <DetailRow label="Use Case" value={detailsVoucher.useCase || "—"} />
                        <DetailRow label="Note" value={detailsVoucher.note || "—"} />
                        <DetailRow label="Format" value={detailsVoucher.format || "—"} />
                        <DetailRow label="Code Length" value={detailsVoucher.codeLength || "—"} />
                        <DetailRow label="First Login" value={detailsVoucher.firstLogin} />
                        <DetailRow label="Expires On" value={<span className="text-teal-500">{detailsVoucher.expiresOn}</span>} />
                        <DetailRow label="Agent" value={detailsVoucher.agentName || "System generated"} />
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
                        <button type="button" onClick={() => setNoteModalOpen(false)} className="h-11 px-5 rounded border border-text/10 text-text/70 hover:bg-pale">
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={confirmNoteSelection}
                            disabled={!selectedNote || loadingBatch}
                            className="h-11 px-5 rounded bg-primary text-paper disabled:opacity-50"
                        >
                            {loadingBatch ? "Loading…" : "View & Download"}
                        </button>
                    </div>
                }
            >
                <div className="flex flex-col gap-3 p-1">
                    <h3 className="text-sm font-medium">Download by Note</h3>

                    {batchesLoading && (
                        <p className="text-sm text-text/40">Loading notes…</p>
                    )}

                    {!batchesLoading && batches.length === 0 && !batchesError && (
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

                    {batchesError && (
                        <p className="text-sm text-danger">{batchesError}</p>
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