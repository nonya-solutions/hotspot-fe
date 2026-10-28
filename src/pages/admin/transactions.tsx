import {
  DownloadSimple,
  Receipt,
  CurrencyDollar,
  ArrowsClockwise
} from "@phosphor-icons/react"
import { useEffect, useMemo, useState } from "react"
import Table, { ColumnOverride, TextCrop, RowActionsMenu } from "../../components/Table"
import Modal from "../../components/Modal"
import StatCard from "../../components/StatCard"
import DatePicker from "../../components/DatePicker"
import { exportToCSV } from "../../utils/export"
import { printReceipt } from "../../utils/receipt"
import Skeleton from "../../components/Skeleton"
import { Base } from "../../components/core"
import { Get, Post } from "../../api/index"
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip
} from "recharts"

export interface Transaction extends Base {
  transactionId: string
  requestId: string
  operation: "topup" | "deduct"
  note: string
  amount: number
  balance: number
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

interface TransactionListResponse {
  transactions: Transaction[]
}

interface TransactionDayTotal {
  day: string
  date: string
  topup: number
  deduct: number
}

interface TransactionStatsResponse {
  stats: TransactionDayTotal[]
}

const PAGE_SIZE = 10

// Transactions are an append-only ledger — no "Trash" tab, since there is
// no soft-delete here, unlike Vouchers.
const TABS = ["All", "Topups", "Deductions"] as const
type Tab = typeof TABS[number]

const tabToFilters = (tab: Tab): FilterColumn[] => {
  switch (tab) {
    case "Topups":
      return [{ column: "operation", operator: "=", value: "topup" }]
    case "Deductions":
      return [{ column: "operation", operator: "=", value: "deduct" }]
    default:
      return []
  }
}

const chartTooltipStyle = {
    contentStyle: { background: "transparent", border: "none", padding: 0 },
    wrapperStyle: { maxWidth: "min(90vw, 280px)", whiteSpace: "normal" },
    wrapperClassName: "!bg-pale !text-text !border !border-text/10 !rounded-lg !text-xs !px-3 !py-2 !shadow-lg !max-w-[min(90vw,280px)]",
}

const OperationPill = ({ operation }: { operation: string }) => {
  const isTopup = operation === "topup"
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-sm font-medium ${isTopup ? "bg-emerald-500/5 text-emerald-400 border border-emerald-500/5" : "bg-danger/5 text-danger border border-danger/5"}`}>
      {operation}
    </span>
  )
}

const formatUGX = (num: number) => `UGX ${num.toLocaleString()}`

export default function Transactions() {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [totalTransactions, setTotalTransactions] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [search, setSearch] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [page, setPage] = useState(1)
  const [activeTab, setActiveTab] = useState<Tab>("All")
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")

  const [viewingItem, setViewingItem] = useState<Transaction | null>(null)

  const [chartData, setChartData] = useState<TransactionDayTotal[]>([])

  // Debounce free-text search before it triggers a server round-trip.
  useEffect(() => {
    const handle = setTimeout(() => setDebouncedSearch(search), 350)
    return () => clearTimeout(handle)
  }, [search])

  // Reset to page 1 whenever the filter shape changes.
  useEffect(() => {
    setPage(1)
  }, [activeTab, debouncedSearch, startDate, endDate])

  const loadTransactions = async () => {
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

      const res = await Post<TransactionListResponse, APIRequest>("transactions/list", body)
      if (res.status >= 400) {
        setError(res.msg)
      } else {
        setTransactions(res.data.transactions ?? [])
        setTotalTransactions(res.pagination?.total ?? 0)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "failed to load transactions")
    } finally {
      setLoading(false)
    }
  }

  const loadStats = async () => {
    try {
      const res = await Get<TransactionStatsResponse>("transactions/stats")
      if (res.status >= 400) {
        console.warn("transactions/stats failed:", res.status, res.msg)
        return
      }
      setChartData(res.data.stats ?? [])
    } catch (err) {
      console.warn("transactions/stats request failed:", err)
    }
  }

  useEffect(() => {
    loadTransactions()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, activeTab, debouncedSearch, startDate, endDate])

  useEffect(() => {
    loadStats()
  }, [])

  // Stats cards reflect the current page only for topup/deduct sums,
  // since a true all-time sum needs a dedicated aggregate endpoint (same
  // caveat as Vouchers' Provisioned/Expired cards). Total Entries uses
  // the real server-side total across all pages.
  const stats = useMemo(() => {
    const totalTopup = transactions.filter(t => t.operation === "topup").reduce((acc, t) => acc + t.amount, 0)
    const totalDeduct = transactions.filter(t => t.operation === "deduct").reduce((acc, t) => acc + t.amount, 0)
    return { totalCount: totalTransactions, totalTopup, totalDeduct }
  }, [transactions, totalTransactions])

  const barData = chartData.map(point => ({
    name: point.day,
    Topup: point.topup,
    Deduct: point.deduct,
  }))

  const totalPages = Math.max(1, Math.ceil(totalTransactions / PAGE_SIZE))

  const overrides: Partial<Record<keyof Transaction, ColumnOverride<Transaction>>> = {
    transactionId: {
      label: "Transaction ID",
      render: (v) => <TextCrop text={String(v)} maxWidth="max-w-[120px]" />
    },
    requestId: {
      label: "Request ID",
      render: (v) => <TextCrop text={String(v)} maxWidth="max-w-[100px]" />
    },
    operation: {
      label: "Operation",
      render: (v) => <OperationPill operation={String(v)} />
    },
    note: {
      label: "Note",
      render: (v) => <TextCrop text={String(v)} maxWidth="max-w-[160px]" />
    },
    amount: {
      label: "Amount",
      render: (v, row) => (
        <span className={row.operation === "topup" ? "text-emerald-400 font-medium" : "text-text/80"}>
          {formatUGX(Number(v))}
        </span>
      )
    },
    balance: {
      label: "Balance",
      render: (v) => formatUGX(Number(v))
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
        <StatCard icon={<Receipt size={18} weight="fill" />} label="Total Entries" title={String(stats.totalCount)} caption="All time ledger entries" />
        <StatCard icon={<CurrencyDollar size={18} weight="fill" />} label="Total Inflows" title={formatUGX(stats.totalTopup)} caption="Sum of topups (this page)" />
        <StatCard icon={<ArrowsClockwise size={18} weight="fill" />} label="Total Deductions" title={formatUGX(stats.totalDeduct)} caption="Sum of deductions (this page)" />
      </div>

      <div className=" rounded-lg border border-text/10 p-4 text-text">
        <h3 className="text-sm text-text/60 mb-4">Transaction Activity (7d)</h3>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={barData}>
            <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "currentColor" }} />
            <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "currentColor" }} />
            <Tooltip cursor={false} {...chartTooltipStyle} />
            <Bar dataKey="Topup" fill="#1e8c78" fillOpacity={0.7} radius={[4, 4, 0, 0]} />
            <Bar dataKey="Deduct" fill="#1e8c78" fillOpacity={0.3} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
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

      <div className="py-2 flex gap-3 border-b border-text/10">
        <div className="flex items-center justify-between w-full gap-3 flex-wrap">
          <div className="flex items-center gap-3 flex-1 min-w-[300px]">
            <input
              className="bg-pale rounded h-12 p-4 text-sm outline-none flex-1 max-w-sm"
              placeholder="Search by memo, request ID..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>

          <div className="flex items-center gap-3">
            <DatePicker start={startDate} setStart={setStartDate} end={endDate} setEnd={setEndDate} />
            <button type="button" onClick={() => exportToCSV(transactions, "transactions.csv")} className="flex items-center gap-2 px-5 h-12 border border-text/10 rounded text-sm hover:bg-pale">
              <DownloadSimple /> Export
            </button>
          </div>
        </div>
      </div>

      {loading && <div className="flex flex-col gap-2"><Skeleton className="h-10" /><Skeleton className="h-10" /><Skeleton className="h-10" /></div>}

      <Table
        pagination={{
          currentPage: page,
          totalPages,
          onPageChange: setPage,
          pageSize: PAGE_SIZE,
          totalRows: totalTransactions,
        }}
        data={transactions}
        overrides={overrides}
        renderRowActions={item => (
          <RowActionsMenu
            onDetails={() => setViewingItem(item)}
          // No onEdit/onDelete passed: transactions are read-only, and
          // RowActionsMenu (onEdit/onDelete now optional) only renders
          // the buttons whose handler is actually supplied.
          />
        )}
      />

      {/* Details Slide-Over Drawer */}
      <Modal open={!!viewingItem} position="right" onClose={() => setViewingItem(null)}>
        <div className="flex flex-col gap-6 p-2">
          <div>
            <h2 className="text-lg font-semibold">Transaction Details</h2>
            <p className="text-sm text-text/60">Complete audit record</p>
          </div>

          {viewingItem && (
            <div className="flex flex-col gap-4 text-sm">
              <div className="bg-pale p-3 rounded-lg flex flex-col gap-1">
                <span className="text-xs text-text/50">Transaction ID</span>
                <span className="font-mono font-medium">{viewingItem.transactionId}</span>
              </div>
              <div className="bg-pale p-3 rounded-lg flex flex-col gap-1">
                <span className="text-xs text-text/50">Request ID</span>
                <span className="font-mono text-xs break-all">{viewingItem.requestId}</span>
              </div>
              <div className="bg-pale p-3 rounded-lg flex flex-col gap-1">
                <span className="text-xs text-text/50">Operation Type</span>
                <div><OperationPill operation={viewingItem.operation} /></div>
              </div>
              <div className="bg-pale p-3 rounded-lg flex flex-col gap-1">
                <span className="text-xs text-text/50">Amount</span>
                <span className="font-semibold">{formatUGX(viewingItem.amount)}</span>
              </div>
              <div className="bg-pale p-3 rounded-lg flex flex-col gap-1">
                <span className="text-xs text-text/50">Resulting Balance</span>
                <span className="font-semibold">{formatUGX(viewingItem.balance)}</span>
              </div>
              <div className="bg-pale p-3 rounded-lg flex flex-col gap-1">
                <span className="text-xs text-text/50">Note / Memo</span>
                <span>{viewingItem.note}</span>
              </div>
              <div className="bg-pale p-3 rounded-lg flex flex-col gap-1">
                <span className="text-xs text-text/50">Created On</span>
                <span>{viewingItem.CreatedAt}</span>
              </div>
            </div>
          )}

          <div className="pt-4 flex gap-2">
            <button
              type="button"
              onClick={() => printReceipt("Transaction Receipt", viewingItem)}
              className="flex-1 h-11 rounded border border-text/10 hover:bg-pale font-medium"
            >
              Print Receipt
            </button>
            <button
              type="button"
              onClick={() => setViewingItem(null)}
              className="flex-1 h-11 rounded border border-text/10 hover:bg-pale font-medium"
            >
              Close
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}