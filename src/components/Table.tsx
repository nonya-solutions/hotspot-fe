import { ReactNode, useEffect, useMemo, useRef, useState } from "react"

import Checkbox, { CheckboxProps } from "./Checkbox"
import { SkeletonDataTable } from "./PageSkeletons"
import type { SwitchProps } from "./Switch"
import Modal from "./Modal"
import Empty from "./Empty"

import {
    CaretLeft,
    CaretRight,
    DotsThreeOutline,
    Eye,
    PencilIcon,
    Trash,
} from "@phosphor-icons/react"

export interface ColumnOverride<T> {
    label?: string
    hidden?: boolean
    render?: (value: T[keyof T], row: T) => ReactNode
}

export interface PaginationProps {
    currentPage: number
    totalPages: number
    onPageChange: (page: number) => void
    pageSize?: number
    totalRows?: number
}

export interface Props<T extends object> {
    data: T[]

    overrides?: Partial<Record<keyof T, ColumnOverride<T>>>
    excludeColumns?: readonly (keyof T)[]
    /**
     * Exactly these columns, in this order (overrides may render ones
     * the row doesn't carry). Use it to keep database fields out of view.
     */
    columns?: readonly (keyof T)[]
    renderRowActions?: (row: T, index: number) => ReactNode
    CheckboxComponent?: React.ComponentType<CheckboxProps>
    /** @deprecated booleans render as a Yes/No badge. */
    SwitchComponent?: React.ComponentType<SwitchProps>

    /**
     * Fired whenever the selection changes, with the currently selected rows.
     */
    onSelectionChange?: (rows: T[]) => void
    /** false: no checkboxes, for pages where rows can only be read. */
    selectable?: boolean

    /**
     * When provided, renders pagination controls below the table.
     * Pagination is fully controlled: this component never slices
     * `data` itself, it only renders `data` as given and delegates
     * page changes to `onPageChange`.
     */
    pagination?: PaginationProps

    /** First load in progress: show skeleton rows instead of "no data". */
    loading?: boolean

    /**
     * Optional corner ribbon per row (e.g. a voucher's state): a diagonal
     * band on the top-right of each phone card and each desktop row.
     */
    ribbon?: (row: T) => RibbonSpec | null | undefined
}

export interface RibbonSpec {
    label: string
    /** Solid background + text colour classes, e.g. "bg-amber-500 text-white". */
    className: string
}

/* Satin look without a gradient: darker inset edges leave a lighter
   centre stripe, plus a soft drop shadow under the band. */
const SATIN = "shadow-[inset_0_3px_3px_-1px_rgba(0,0,0,0.3),inset_0_-3px_3px_-1px_rgba(0,0,0,0.3),0_3px_8px_rgba(0,0,0,0.28)] [text-shadow:0_1px_1px_rgba(0,0,0,0.35)]"

/**
 * Diagonal ribbon pinned to the top-right corner of a `relative
 * overflow-hidden` box. "md" for cards and panels, "sm" for table rows.
 */
export const CornerRibbon = ({ label, className, size = "md" }: RibbonSpec & { size?: "md" | "sm" }) => (
    <div aria-hidden className={`pointer-events-none absolute right-0 top-0 z-[1] overflow-hidden ${size === "md" ? "h-24 w-24" : "h-[60px] w-[60px]"}`}>
        <span
            className={`ribbon-in absolute block rotate-45 text-center font-bold uppercase ${SATIN} ${size === "md"
                ? "-right-[48px] top-[24px] w-[140px] py-[6px] text-[10px] leading-3 tracking-[0.14em]"
                : "-right-[27px] top-[10px] w-[90px] py-[3px] text-[7.5px] leading-[10px] tracking-[0.08em]"} ${className}`}
        >
            {label}
        </span>
    </div>
)

export const TextCrop = ({
    text,
    maxWidth = "max-w-[140px]",
}: {
    text: string
    maxWidth?: string
}) => (
    <div className={`truncate ${maxWidth}`} title={text}>
        {text}
    </div>
)

const HIDDEN_COLUMNS = new Set([
    "ID",
    "CreatedAt",
    "UpdatedAt",
    "DeletedAt",
])

export interface RowAction {
    label: string
    icon?: ReactNode
    onClick: () => void
}

export interface RowActionsMenuProps {
    onEdit?: () => void
    onDelete?: () => void
    onDetails?: () => void
    /** Extra entries shown between Edit and Delete. */
    actions?: RowAction[]
}

export const RowActionsMenu = ({
    onEdit,
    onDelete,
    onDetails,
    actions = [],
}: RowActionsMenuProps) => {
    const [open, setOpen] = useState(false)

    return (
        <div className="flex">
            <button
                type="button"
                className="h-8 w-8 shrink-0 flex items-center justify-center rounded-lg text-text/60 transition-colors hover:bg-text/10 hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                onClick={() => setOpen(o => !o)}
                aria-label="Row menu"
                title="More actions"
            >
                <DotsThreeOutline size={18} weight="fill" />
            </button>

            <Modal
                open={open}
                className="w-64 max-w-[85vw]"
                position="right"
                onClose={() => setOpen(false)}
            >
                <div className="gap-2 flex flex-col">
                    {onDetails && (
                        <button
                            type="button"
                            onClick={() => {
                                onDetails()
                                setOpen(false)
                            }}
                            className="h-14 flex items-center p-4 gap-4 rounded-lg hover:bg-pale w-full bg-text/[0.04]"
                        >
                            <Eye size={16} weight="fill" />
                            Details
                        </button>
                    )}

                    {
                        onEdit && <button
                            type="button"
                            onClick={() => {
                                onEdit?.()
                                setOpen(false)
                            }}
                            className="h-14 flex items-center p-4 gap-4 rounded-lg hover:bg-pale w-full bg-text/[0.04]"
                        >
                            <PencilIcon size={16} weight="fill" />
                            Edit
                        </button>
                    }

                    {actions.map(a => (
                        <button
                            key={a.label}
                            type="button"
                            onClick={() => {
                                a.onClick()
                                setOpen(false)
                            }}
                            className="h-14 flex items-center p-4 gap-4 rounded-lg hover:bg-pale w-full bg-text/[0.04]"
                        >
                            {a.icon}
                            {a.label}
                        </button>
                    ))}

                    {onDelete && (
                        <button
                            type="button"
                            onClick={() => {
                                onDelete?.()
                                setOpen(false)
                            }}
                            className="h-14 flex items-center p-4 gap-4 rounded-lg hover:bg-pale w-full bg-text/[0.04]"
                        >
                            <Trash size={16} />
                            Delete
                        </button>
                    )}
                </div>
            </Modal>
        </div>
    )
}

/** Read-only yes/no badge for boolean fields (a switch looks clickable). */
export const YesNo = ({ value, yes = "Yes", no = "No" }: { value: boolean; yes?: string; no?: string }) => (
    <span className={`inline-flex items-center gap-1.5 text-xs px-2 py-0.5 rounded-lg whitespace-nowrap ${value ? "bg-primary/10 text-primary" : "bg-text/[0.06] text-text/50"}`}>
        <span className={`w-1.5 h-1.5 rounded-full ${value ? "bg-primary" : "bg-text/30"}`} />
        {value ? yes : no}
    </span>
)

const generateColumns = <T extends object>(
    row: T,
    excludeColumns: readonly (keyof T)[] = []
): (keyof T)[] => {
    const keys = Object.keys(row) as (keyof T)[]

    return keys.filter(
        key =>
            !HIDDEN_COLUMNS.has(String(key)) &&
            !excludeColumns.includes(key)
    )
}

export const PaginationControls = ({
    currentPage,
    totalPages,
    onPageChange,
    pageSize,
    totalRows,
}: PaginationProps) => {
    const hasPrev = currentPage > 1
    const hasNext = currentPage < totalPages

    const rangeLabel = useMemo(() => {
        if (!pageSize || !totalRows) {
            return null
        }

        const start = (currentPage - 1) * pageSize + 1
        const end = Math.min(currentPage * pageSize, totalRows)

        return `${start}-${end} of ${totalRows}`
    }, [currentPage, pageSize, totalRows])

    return (
        <div className="flex items-center justify-between pt-4 mt-2 w-full">
            <div className="text-sm text-text/50">
                {rangeLabel ?? `Page ${currentPage} of ${totalPages}`}
            </div>

            <div className="flex items-center gap-2">
                <button
                    type="button"
                    onClick={() => hasPrev && onPageChange(currentPage - 1)}
                    disabled={!hasPrev}
                    aria-label="Previous page"
                    className="h-8 w-8 flex items-center justify-center rounded-lg disabled:opacity-30 disabled:cursor-not-allowed hover:bg-pale enabled:hover:bg-pale bg-text/[0.04]"
                >
                    <CaretLeft size={16} />
                </button>

                <div className="text-sm px-2">
                    {currentPage} / {totalPages}
                </div>

                <button
                    type="button"
                    onClick={() => hasNext && onPageChange(currentPage + 1)}
                    disabled={!hasNext}
                    aria-label="Next page"
                    className="h-8 w-8 flex items-center justify-center rounded-lg disabled:opacity-30 disabled:cursor-not-allowed hover:bg-pale enabled:hover:bg-pale bg-text/[0.04]"
                >
                    <CaretRight size={16} />
                </button>
            </div>
        </div>
    )
}

const Table = <T extends object>({
    data,
    overrides,
    excludeColumns = [],
    columns: onlyColumns,
    renderRowActions,
    CheckboxComponent = Checkbox,
    onSelectionChange,
    selectable = true,
    pagination,
    loading,
    ribbon,
}: Props<T>) => {
    const rows = data ?? []

    /**
     * Columns are derived from the first row's shape.
     * Only recompute when the row shape or excluded columns change.
     */
    const columnsKey =
        rows.length > 0
            ? Object.keys(rows[0]).join(",")
            : ""

    const excludeColumnsKey = excludeColumns.join(",") + "|" + (onlyColumns ?? []).join(",")

    const columns = useMemo(
        () =>
            onlyColumns ? [...onlyColumns] : rows.length > 0
                ? generateColumns(
                    rows[0],
                    excludeColumns
                )
                : [],
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [columnsKey, excludeColumnsKey]
    )

    const [selected, setSelected] = useState<Set<number>>(
        new Set()
    )

    /**
     * Reset selection when the row count changes
     * (e.g. after a delete or search filter) so stale
     * indices cannot linger.
     *
     * Also reset on page change, since row indices are
     * page-local and selecting across a page change would
     * otherwise select the wrong rows.
     */
    const rowCount = rows.length
    const currentPage = pagination?.currentPage

    const prevRowCountRef = useRef(rowCount)
    const prevPageRef = useRef(currentPage)

    useEffect(() => {
        const rowCountChanged = prevRowCountRef.current !== rowCount
        const pageChanged = prevPageRef.current !== currentPage

        if (rowCountChanged || pageChanged) {
            prevRowCountRef.current = rowCount
            prevPageRef.current = currentPage
            setSelected(new Set())
        }
    }, [rowCount, currentPage])

    /**
     * Only notify the parent when the selection Set itself changes.
     *
     * This avoids notifying the parent simply because `rows`
     * received a new array reference.
     */
    const lastReportedRef =
        useRef<Set<number> | null>(null)

    useEffect(() => {
        if (lastReportedRef.current === selected) {
            return
        }

        lastReportedRef.current = selected

        onSelectionChange?.(
            rows.filter((_, index) =>
                selected.has(index)
            )
        )

        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selected])

    /**
     * `excludeColumns` removes columns entirely.
     * `overrides.hidden` can additionally hide generated columns.
     */
    const visibleColumns = columns.filter(
        column => !overrides?.[column]?.hidden
    )

    const allSelected =
        rows.length > 0 &&
        selected.size === rows.length

    const someSelected =
        selected.size > 0 && !allSelected

    const toggleAll = () => {
        setSelected(
            allSelected
                ? new Set()
                : new Set(rows.map((_, index) => index))
        )
    }

    const toggleRow = (index: number) => {
        setSelected(previous => {
            const next = new Set(previous)

            if (next.has(index)) {
                next.delete(index)
            } else {
                next.add(index)
            }

            return next
        })
    }

    if (loading && rows.length === 0) {
        return <SkeletonDataTable cols={Math.min(columns?.length || visibleColumns.length || 5, 7)} />
    }
    if (data?.length === 0) {
        return <Empty />
    }

    const label = (column: keyof T) => overrides?.[column]?.label ?? String(column)

    const renderCell = (row: T, column: keyof T): ReactNode => {
        const override = overrides?.[column]
        const value = row[column]
        if (override?.render) return override.render(value, row)
        if (typeof value === "boolean") {
            return <YesNo value={value} />
        }
        return String(value ?? "")
    }

    const [titleColumn, ...detailColumns] = visibleColumns

    return (
        <div className="w-full">
            {/* Mobile: one card per row */}
            <div className="md:hidden flex flex-col gap-3">
                <div className="flex items-center justify-between px-1">
                    {selectable ? <label className="flex items-center gap-2 text-sm text-text/60">
                        <CheckboxComponent
                            checked={allSelected}
                            indeterminate={someSelected}
                            onChange={toggleAll}
                            aria-label="Select all rows"
                        />
                        Select all
                    </label> : <span />}
                    <span className="text-xs text-text/40">{rows.length} shown</span>
                </div>

                {rows.map((row, rowIndex) => {
                    const rb = ribbon?.(row)
                    return (
                    <div
                        key={rowIndex}
                        className={`relative overflow-hidden rounded-xl p-4 flex flex-col gap-3 ${selected.has(rowIndex) ? "bg-primary/10" : "bg-pale"}`}
                    >
                        {rb && <CornerRibbon {...rb} />}
                        <div className="flex items-start gap-3">
                            {selectable && <div className="pt-0.5">
                                <CheckboxComponent
                                    checked={selected.has(rowIndex)}
                                    onChange={() => toggleRow(rowIndex)}
                                    aria-label={`Select row ${rowIndex + 1}`}
                                />
                            </div>}
                            <div className="flex-1 min-w-0 font-medium break-words">
                                {titleColumn !== undefined && renderCell(row, titleColumn)}
                            </div>
                            {renderRowActions && <div className={`shrink-0 ${rb ? "mr-12" : ""}`}>{renderRowActions(row, rowIndex)}</div>}
                        </div>

                        {detailColumns.length > 0 && (
                            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                                {detailColumns.map((column, i) => (
                                    <div key={i} className="min-w-0">
                                        <dt className="text-xs text-text/40 truncate">{label(column)}</dt>
                                        <dd className="min-w-0 break-words">{renderCell(row, column)}</dd>
                                    </div>
                                ))}
                            </dl>
                        )}
                    </div>
                    )
                })}
            </div>

            {/* Desktop: a real table, so each column is as wide as its widest
                cell. Cells that must not wrap (dates, amounts) widen their
                column instead of spilling into the next one or the actions. */}
            <div className="hidden md:block overflow-x-auto w-full">
                <table className="w-full border-separate border-spacing-0 text-left">
                    <thead>
                        <tr className="text-sm text-text/50">
                            {selectable && <th scope="col" className="w-10 pb-3 pl-2 font-normal align-middle">
                                <CheckboxComponent
                                    checked={allSelected}
                                    indeterminate={someSelected}
                                    onChange={toggleAll}
                                    aria-label="Select all rows"
                                />
                            </th>}
                            {visibleColumns.map((column, index) => (
                                <th scope="col" key={index} className="min-w-[120px] px-3 pb-3 font-normal whitespace-nowrap align-middle">
                                    {label(column)}
                                </th>
                            ))}
                            {renderRowActions && <th scope="col" className="w-12 pb-3"><span className="sr-only">Actions</span></th>}
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((row, rowIndex) => {
                            const rb = ribbon?.(row)
                            return (
                            <tr
                                key={rowIndex}
                                className={`group/row transition-colors ${selected.has(rowIndex) ? "bg-primary/10" : "hover:bg-text/[0.04]"}`}
                            >
                                {selectable && <td className="w-10 py-3 pl-2 align-middle rounded-l-lg">
                                    <CheckboxComponent
                                        checked={selected.has(rowIndex)}
                                        onChange={() => toggleRow(rowIndex)}
                                        aria-label={`Select row ${rowIndex + 1}`}
                                    />
                                </td>}
                                {visibleColumns.map((column, columnIndex) => (
                                    <td
                                        key={columnIndex}
                                        className={`px-3 py-3 align-middle ${!renderRowActions && columnIndex === visibleColumns.length - 1 ? "rounded-r-lg" : ""}`}
                                    >
                                        {renderCell(row, column)}
                                    </td>
                                ))}
                                {renderRowActions && (
                                    <td className={`py-3 align-middle rounded-r-lg ${rb ? "relative w-24 overflow-hidden pr-14" : "w-12 pr-2"}`}>
                                        {/* the actions sit left of the ribbon (pr-14) */}
                                        {rb && <CornerRibbon {...rb} size="sm" />}
                                        <div className="flex items-center justify-end">{renderRowActions(row, rowIndex)}</div>
                                    </td>
                                )}
                            </tr>
                            )
                        })}
                    </tbody>
                </table>
            </div>

            {pagination && pagination.totalPages > 1 && (
                <PaginationControls {...pagination} pageSize={pagination.pageSize ?? 10} />
            )}
        </div>
    )
}

export default Table
