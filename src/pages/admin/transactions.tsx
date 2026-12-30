import { useLive } from "../../live/stream"
import {
  DownloadSimple,
  Receipt,
  CurrencyDollar
} from "@phosphor-icons/react"
import { useEffect, useMemo, useState } from "react"
import Table, { ColumnOverride, TextCrop, RowActionsMenu } from "../../components/Table"
import Modal from "../../components/Modal"
import StatCard from "../../components/StatCard"
import DatePicker from "../../components/DatePicker"
import { exportToCSV } from "../../utils/export"
import { printReceipt } from "../../utils/receipt"
import { Base } from "../../components/core"
import { Get, Post } from "../../api/index"
import { getCurrency } from "../../utils/currency"
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip
} from "recharts"
import { SkeletonChart } from "../../components/Skeleton"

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
    wrapperClassName: "!bg-overlay !border-0 !ring-1 !ring-text/10 !text-text !rounded-lg !text-xs !px-3 !py-2 !shadow-md !max-w-[min(90vw,280px)]",
}

const OperationPill = ({ operation }: { operation: string }) => {
  const isTopup = operation === "topup"
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-lg text-sm font-medium ${isTopup ? "bg-emerald-500/5 text-emerald-400 border-emerald-500/5" : "bg-danger/5 text-danger"}`}>
      {isTopup ? "Money in" : "Money out"}
    </span>
  )
}

const formatUGX = (num: number) => `${getCurrency()} ${num.toLocaleString()}`

const formatWhen = (v: unknown) => {
  const d = new Date(String(v ?? ""))
  return Number.isNaN(d.getTime()) ? String(v ?? "—") : d.toLocaleString(undefined, { year: "numeric", month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit" })
}

/** Plain description of a ledger entry. */
const noteLabel = (note: string) => ({
  "collection": "Mobile Money sale",
  "voucher txn charges": "Sale fee",
  "sms charges": "SMS",
  "top-up fee": "Top-up fee",
  "txn charges": "Transaction fee",
  "disbursement": "Payout",
} as Record<string, string>)[note] ?? (note ? note.charAt(0).toUpperCase() + note.slice(1) : "—")

const printTransaction = (t: Transaction) => printReceipt({
  title: "Transaction receipt",
  reference: t.transactionId,
  amount: `${t.operation === "topup" ? "+" : "−"} ${formatUGX(t.amount)}`,
  amountCaption: noteLabel(t.note),
  lines: [
    { label: "Transaction ID", value: t.transactionId, mono: true },
    { label: "Type", value: t.operation === "topup" ? "Money in" : "Money out" },
    { label: "Description", value: noteLabel(t.note) },
    { label: "Balance after", value: formatUGX(t.balance) },
    { label: "Date", value: formatWhen(t.CreatedAt) },
  ],
})

export default function Transactions() {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [totalTransactions, setTotalTransactions] = useState(0)
  const [loading, setLoading] = useState(true)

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

  // quiet: live refreshes reload in place, without the loading state.
  const loadTransactions = async (quiet = false) => {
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

      const res = await Post<TransactionListResponse, APIRequest>("transactions/list", body)
      if (res.status < 400) {
        setTransactions(res.data.transactions ?? [])
        setTotalTransactions(res.pagination?.total ?? 0)
      }
    } catch {
            // already shown as a toast by the API client
        } finally {
      setLoading(false)
    }
  }

  useLive(["transaction", "wallet"], () => {
    loadTransactions(true)
    loadStats()
  })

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
    return { totalCount: totalTransactions, totalTopup }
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
    operation: {
      label: "Type",
      render: (v) => <OperationPill operation={String(v)} />
    },
    note: {
      label: "Description",
      render: (v) => <TextCrop text={noteLabel(String(v))} maxWidth="max-w-[160px]" />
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
    CreatedAt: {
      label: "Date",
      render: (v) => <span className="whitespace-nowrap">{formatWhen(v)}</span>
    },
  }

  return (
    <div className="flex flex-col gap-6 w-full pb-10">

      <div className="flex flex-wrap gap-3">
        <StatCard loading={loading} icon={<Receipt size={18} weight="fill" />} label="Total Entries" title={String(stats.totalCount)} caption="All time ledger entries" />
        <StatCard loading={loading} icon={<CurrencyDollar size={18} weight="fill" />} to="/admin/sales" label="Total Inflows" title={formatUGX(stats.totalTopup)} caption="Sum of topups (this page)" />
      </div>

      <div className=" rounded-xl p-4 text-text bg-pale">
        <h3 className="text-sm text-text/60 mb-4">Transaction Activity (7d)</h3>
        {loading ? <SkeletonChart height={220} /> : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={barData}>
                <XAxis dataKey="name" axisLine={{ stroke: "currentColor", strokeOpacity: 0.2 }} tickLine={false} tick={{ fontSize: 12, fill: "currentColor" }} />
                <YAxis axisLine={{ stroke: "currentColor", strokeOpacity: 0.2 }} tickLine={false} tick={{ fontSize: 12, fill: "currentColor" }} />
                <Tooltip cursor={false} {...chartTooltipStyle} />
                <Bar dataKey="Topup" fill="var(--chart-6)" maxBarSize={32} radius={[6, 6, 0, 0]} />
                <Bar dataKey="Deduct" fill="var(--chart-4)" maxBarSize={32} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
        )}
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

      <div className="py-2 flex gap-3">
        <div className="flex items-center justify-between w-full gap-3 flex-wrap">
          <div className="flex items-center gap-3 flex-1 w-full sm:w-auto sm:min-w-[300px]">
            <input
              className="bg-field rounded-lg h-12 p-4 text-sm outline-none flex-1 w-full sm:max-w-sm"
              placeholder="Search by memo, request ID..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full sm:w-auto">
            <DatePicker start={startDate} setStart={setStartDate} end={endDate} setEnd={setEndDate} />
            <button type="button" onClick={() => exportToCSV(transactions, "transactions.csv")} className="flex items-center gap-2 px-3 sm:px-5 h-11 sm:h-12 rounded-lg text-sm hover:bg-pale bg-text/[0.04]">
              <DownloadSimple /> Export
            </button>
          </div>
        </div>
      </div>


      <Table
                loading={loading}
        pagination={{
          currentPage: page,
          totalPages,
          onPageChange: setPage,
          pageSize: PAGE_SIZE,
          totalRows: totalTransactions,
        }}
        data={transactions}
        overrides={overrides}
        columns={["transactionId", "operation", "note", "amount", "balance", "CreatedAt"]}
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
            <p className="text-sm text-text/60">One entry in your wallet</p>
          </div>

          {viewingItem && (
            <div className="flex flex-col gap-4 text-sm">
              <div className="bg-pale p-3 rounded-lg flex flex-col gap-1">
                <span className="text-xs text-text/50">Transaction ID</span>
                <span className="font-mono font-medium">{viewingItem.transactionId}</span>
              </div>
              <div className="bg-pale p-3 rounded-lg flex flex-col gap-1">
                <span className="text-xs text-text/50">Type</span>
                <div><OperationPill operation={viewingItem.operation} /></div>
              </div>
              <div className="bg-pale p-3 rounded-lg flex flex-col gap-1">
                <span className="text-xs text-text/50">Amount</span>
                <span className="font-semibold">{formatUGX(viewingItem.amount)}</span>
              </div>
              <div className="bg-pale p-3 rounded-lg flex flex-col gap-1">
                <span className="text-xs text-text/50">Balance after</span>
                <span className="font-semibold">{formatUGX(viewingItem.balance)}</span>
              </div>
              <div className="bg-pale p-3 rounded-lg flex flex-col gap-1">
                <span className="text-xs text-text/50">Description</span>
                <span>{noteLabel(viewingItem.note)}</span>
              </div>
              <div className="bg-pale p-3 rounded-lg flex flex-col gap-1">
                <span className="text-xs text-text/50">Created On</span>
                <span>{formatWhen(viewingItem.CreatedAt)}</span>
              </div>
            </div>
          )}

          <div className="pt-4 flex gap-2">
            <button
              type="button"
              onClick={() => viewingItem && printTransaction(viewingItem)}
              className="flex-1 h-11 rounded-lg hover:bg-pale font-medium bg-text/[0.04]"
            >
              Print Receipt
            </button>
            <button
              type="button"
              onClick={() => setViewingItem(null)}
              className="flex-1 h-11 rounded-lg hover:bg-pale font-medium bg-text/[0.04]"
            >
              Close
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}