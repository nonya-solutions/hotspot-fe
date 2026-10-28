import {
    TrashIcon,
    DownloadSimple,
    Users,
    PaperPlaneRight,
    Money,
    CheckCircle,
} from "@phosphor-icons/react"
import { useEffect, useMemo, useState } from "react"
import { useNavigate } from "react-router"
import Table, { ColumnOverride } from "../../components/Table"
import DatePicker from "../../components/DatePicker"
import DisbursementFormModal, { DisbursementFormValues } from "../../forms/disbursement"
import { Base } from "../../components/core"
import StatCard from "../../components/StatCard"
import { Get, Post } from "../../api/index"
import Modal from "../../components/Modal"
import { useAuthStore } from "../../store/auth"
import { exportToCSV } from "../../utils/export"
import Skeleton from "../../components/Skeleton"
import PaymentModal from "../../components/PaymentModal"
import {
    ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip,
} from "recharts"

// --- Entity Type ---
export interface Disbursement extends Base {
    destinationType: string
    bankName: string
    phoneAccount: string
    payee: string
    amount: number
    transactionId: string
    charges: number
    reason: string
    status: "success" | "pending" | "failed"
}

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

interface DisbursementListResponse {
    disbursements: Disbursement[]
}

interface DisbursementDayTotal {
    day: string
    date: string
    volume: number
}

interface DisbursementStatsResponse {
    stats: DisbursementDayTotal[]
}

const PAGE_SIZE = 10

const TABS = ["All", "Mobile Money", "Bank Transfer", "Pending"] as const
type Tab = typeof TABS[number]

const tabToFilters = (tab: Tab): FilterColumn[] => {
    switch (tab) {
        case "Mobile Money":
            return [{ column: "destination_type", operator: "=", value: "Mobile Money" }]
        case "Bank Transfer":
            return [{ column: "destination_type", operator: "=", value: "Bank Transfer" }]
        case "Pending":
            return [{ column: "status", operator: "=", value: "pending" }]
        default:
            return []
    }
}

const chartTooltipStyle = {
    contentStyle: { background: "transparent", border: "none", padding: 0 },
    wrapperStyle: { maxWidth: "min(90vw, 280px)", whiteSpace: "normal" },
    wrapperClassName: "!bg-pale !text-text !border !border-text/10 !rounded-lg !text-xs !px-3 !py-2 !shadow-lg !max-w-[min(90vw,280px)]",
}

const StatusPill = ({ status }: { status: string }) => {
    if (status === "success") {
        return (
            <span className="inline-flex items-center px-2 py-0.5 rounded bg-emerald-500 text-paper text-xs font-medium">
                {status}
            </span>
        )
    }
    return (
        <span className="inline-flex items-center px-2 py-0.5 rounded bg-paper text-text text-xs font-medium border border-text/10">
            {status}
        </span>
    )
}

const formatUGX = (num: number) => `UGX ${num.toLocaleString()}`

export default function Disbursements() {
    const navigate = useNavigate()
    const [disbursements, setDisbursements] = useState<Disbursement[]>([])
    const [totalDisbursements, setTotalDisbursements] = useState(0)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [
        // submitting
        , setSubmitting] = useState(false)

    const [search, setSearch] = useState("")
    const [debouncedSearch, setDebouncedSearch] = useState("")
    const [page, setPage] = useState(1)
    const [activeTab, setActiveTab] = useState<Tab>("All")
    const [startDate, setStartDate] = useState("")
    const [endDate, setEndDate] = useState("")

    const [modalOpen, setModalOpen] = useState(false)
    const [editingItem, setEditingItem] = useState<Disbursement | null>(null)
    const [selectedItems, setSelectedItems] = useState<Disbursement[]>([])

    const [topupModalOpen, setTopupModalOpen] = useState(false)
    const [topupAmountInput, setTopupAmountInput] = useState("")
    const [topupPaymentOpen, setTopupPaymentOpen] = useState(false)
    const [topupPaymentAmount, setTopupPaymentAmount] = useState(0)

    const [chartData, setChartData] = useState<DisbursementDayTotal[]>([])

    useEffect(() => {
        const params = new URLSearchParams(window.location.search)
        if (params.get("payment") === "success") {
            loadDisbursements()
            loadStats()
            window.history.replaceState({}, "", window.location.pathname)
        }
    }, [])

    const { user } = useAuthStore()

    useEffect(() => {
        const handle = setTimeout(() => setDebouncedSearch(search), 350)
        return () => clearTimeout(handle)
    }, [search])

    useEffect(() => {
        setPage(1)
    }, [activeTab, debouncedSearch, startDate, endDate])

    const loadDisbursements = async () => {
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

            const res = await Post<DisbursementListResponse, APIRequest>("disbursements/list", body)
            if (res.status >= 400) {
                setError(res.msg)
            } else {
                setDisbursements(res.data.disbursements ?? [])
                setTotalDisbursements(res.pagination?.total ?? 0)
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : "failed to load disbursements")
        } finally {
            setLoading(false)
        }
    }

    const loadStats = async () => {
        try {
            const res = await Get<DisbursementStatsResponse>("disbursements/stats")
            if (res.status >= 400) {
                console.warn("disbursements/stats failed:", res.status, res.msg)
                return
            }
            setChartData(res.data.stats ?? [])
        } catch (err) {
            console.warn("disbursements/stats request failed:", err)
        }
    }

    useEffect(() => {
        loadDisbursements()
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [page, activeTab, debouncedSearch, startDate, endDate])

    useEffect(() => {
        loadStats()
    }, [])

    const handleSubmit = async (values: DisbursementFormValues) => {
        setSubmitting(true)
        setError(null)
        try {
            // Edit is not wired to a backend endpoint yet — CreateDisbursement
            // is the only route the backend exposes for writes (disbursements
            // are logged with two ledger transactions at creation time; there
            // is no defined semantics yet for what "editing" a disbursement
            // that already moved money and posted a charge would mean).
            if (editingItem) {
                setError("Editing disbursements is not yet supported")
                return
            }

            const res = await Post<Disbursement, DisbursementFormValues>("disbursements", values)
            if (res.status >= 400) {
                setError(res.msg)
                return
            }
            setModalOpen(false)
            await loadDisbursements()
            await loadStats()
        } catch (err) {
            setError(err instanceof Error ? err.message : "failed to create disbursement")
        } finally {
            setSubmitting(false)
        }
    }

    const deleteSelected = () => {
        // No bulk-delete endpoint exists for disbursements (they're ledger-
        // linked, same reasoning as no edit) — clear the local selection
        // only, don't pretend to delete anything server-side.
        setSelectedItems([])
    }

    // Stats reflect the current page only for volume/success counts (same
    // caveat as Vouchers/Transactions) — a true all-time aggregate would
    // need a dedicated endpoint.
    const stats = useMemo(() => {
        const totalVolume = disbursements.reduce((acc, curr) => acc + curr.amount, 0)
        const success = disbursements.filter(d => d.status === "success").length
        return { totalVolume, success }
    }, [disbursements])

    const barData = chartData.map(point => ({ name: point.day, vol: point.volume }))

    const totalPages = Math.max(1, Math.ceil(totalDisbursements / PAGE_SIZE))

    const overrides: Partial<Record<keyof Disbursement, ColumnOverride<Disbursement>>> = {
        destinationType: { hidden: true },
        bankName: { hidden: true },
        phoneAccount: {
            label: "Destination",
            render: (_v, row) => (
                <div className="flex flex-col justify-center">
                    <span className="text-sm font-medium">{row.phoneAccount}</span>
                    <span className="text-xs text-text/50">
                        {row.destinationType === "Bank Transfer" ? row.bankName : "Mobile Money"}
                    </span>
                </div>
            )
        },
        payee: { label: "Payee" },
        amount: {
            label: "Amount",
            render: (v) => formatUGX(Number(v))
        },
        transactionId: { label: "Transaction ID" },
        charges: {
            label: "Charges",
            render: (v) => formatUGX(Number(v))
        },
        reason: { label: "Reason" },
        status: {
            label: "Status",
            render: (v) => <StatusPill status={String(v)} />
        },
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
                <StatCard icon={<Money size={18} weight="fill" />} label="Total Volume" title={formatUGX(stats.totalVolume)} caption="This page" />
                <StatCard icon={<CheckCircle size={18} weight="fill" />} label="Successful" title={String(stats.success)} caption="Completed (this page)" />
            </div>

            <div className="flex flex-col lg:flex-row gap-4 text-text">
                <div className="flex-1 rounded-lg border border-text/10 p-4 min-h-[240px]">
                    <h3 className="text-sm text-text/60 mb-4">Volume (7d)</h3>
                    <ResponsiveContainer width="100%" height={240}>
                        <BarChart data={barData}>
                            <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "currentColor" }} />
                            <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "currentColor" }} />
                            <Tooltip cursor={false} {...chartTooltipStyle} />
                            <Bar dataKey="vol" fill="#10b981" fillOpacity={0.85} radius={[4, 4, 0, 0]} />
                        </BarChart>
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

            <div className="py-4 flex gap-3 border-b border-text/10">
                {selectedItems.length > 0 ? (
                    <div className="flex items-center justify-between w-full gap-3 bg-pale p-4 rounded-lg">
                        <span className="text-sm font-medium">
                            {selectedItems.length} row(s) selected
                        </span>
                        <div className="flex gap-3">
                            <button type="button" onClick={() => setSelectedItems([])} className="h-11 px-5 rounded border border-text/10 text-text/70 hover:bg-black/10">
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
                                className="bg-pale rounded h-12 p-4 text-sm outline-none flex-1 max-w-sm"
                                placeholder="Search by reason, memo, request ID..."
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                            />
                        </div>

                        <div className="flex items-center gap-3">
                            <DatePicker start={startDate} setStart={setStartDate} end={endDate} setEnd={setEndDate} />
                            <button type="button" onClick={() => { setEditingItem(null); setModalOpen(true) }} className="flex items-center gap-2 px-5 h-12 border border-text/10 rounded text-sm hover:bg-pale">
                                <PaperPlaneRight /> Disburse
                            </button>
                            <button type="button" onClick={() => setTopupModalOpen(true)} className="flex items-center gap-2 px-5 h-12 border border-text/10 rounded text-sm hover:bg-pale">
                                <Money /> Top up
                            </button>
                            <button className="flex items-center gap-2 px-5 h-12 border border-text/10 rounded text-sm hover:bg-pale">
                                <Users /> Recipients
                            </button>
                            <button type="button" onClick={() => exportToCSV(disbursements, "disbursements.csv")} className="flex items-center gap-2 px-5 h-12 border border-text/10 rounded text-sm hover:bg-pale">
                                <DownloadSimple /> Export
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {loading && <div className="flex flex-col gap-2"><Skeleton className="h-10" /><Skeleton className="h-10" /><Skeleton className="h-10" /></div>}

            <Table
                pagination={{
                    currentPage: page,
                    totalPages,
                    onPageChange: setPage,
                    pageSize: PAGE_SIZE,
                    totalRows: totalDisbursements,
                }}
                data={disbursements}
                overrides={overrides}
                onSelectionChange={setSelectedItems}
            />

            <DisbursementFormModal
                open={modalOpen}
                onClose={() => setModalOpen(false)}
                onSubmit={handleSubmit}
                initialValue={editingItem as unknown as (DisbursementFormValues & Base) | null}
            />

            <Modal
                open={topupModalOpen && !topupPaymentOpen}
                onClose={() => setTopupModalOpen(false)}
                actions={
                    <div className="flex gap-3 justify-end w-full">
                        <button type="button" onClick={() => setTopupModalOpen(false)} className="h-11 px-5 rounded border border-text/10 text-text/70 hover:bg-pale">
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                const amt = Number(topupAmountInput)
                                if (amt > 0) {
                                    setTopupPaymentAmount(amt)
                                    setTopupPaymentOpen(true)
                                }
                            }}
                            disabled={Number(topupAmountInput) <= 0}
                            className="h-11 px-5 rounded bg-primary text-paper disabled:opacity-50"
                        >
                            Continue to payment
                        </button>
                    </div>
                }
            >
                <div className="flex flex-col gap-3 p-1">
                    <h3 className="text-sm font-medium">Top up wallet</h3>
                    <label className="flex flex-col gap-1 text-sm">
                        Amount (UGX)
                        <input
                            type="text"
                            inputMode="numeric"
                            value={topupAmountInput.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}
                            onChange={e => setTopupAmountInput(e.target.value.replace(/\D/g, ''))}
                            className="h-11 px-3 rounded outline-0 border border-text/10 bg-paper"
                        />
                    </label>
                </div>
            </Modal>

            <PaymentModal
                open={topupPaymentOpen}
                onClose={() => { setTopupPaymentOpen(false); setTopupModalOpen(false) }}
                onSuccess={() => { setTopupPaymentOpen(false); setTopupModalOpen(false); setTopupAmountInput(""); navigate("/admin/transactions") }}
                amount={topupPaymentAmount}
                currency="UGX"
                description="Wallet top-up"
                txRefPrefix="topup"
                initialPhone={user?.phone}
                initialName={user?.name}
            />
        </div>
    )
}