import { ReactNode, useEffect, useMemo, useRef, useState } from "react"

import List from "./List"
import Checkbox, { CheckboxProps } from "./Checkbox"
import Switch, { SwitchProps } from "./Switch"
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
    renderRowActions?: (row: T, index: number) => ReactNode
    CheckboxComponent?: React.ComponentType<CheckboxProps>
    SwitchComponent?: React.ComponentType<SwitchProps>

    /**
     * Fired whenever the selection changes, with the currently selected rows.
     */
    onSelectionChange?: (rows: T[]) => void

    /**
     * When provided, renders pagination controls below the table.
     * Pagination is fully controlled: this component never slices
     * `data` itself, it only renders `data` as given and delegates
     * page changes to `onPageChange`.
     */
    pagination?: PaginationProps
}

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

export interface RowActionsMenuProps {
    onEdit?: () => void
    onDelete?: () => void
    onDetails?: () => void
}

export const RowActionsMenu = ({
    onEdit,
    onDelete,
    onDetails,
}: RowActionsMenuProps) => {
    const [open, setOpen] = useState(false)

    return (
        <div>
            <button
                type="button"
                className="min-w-max"
                onClick={() => setOpen(o => !o)}
                aria-label="Row menu"
            >
                <DotsThreeOutline size={20} weight="fill" />
            </button>

            <Modal
                open={open}
                className="max-w-[10vw]"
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
                            className="h-14 flex items-center p-4 gap-4 rounded border border-text/5 hover:bg-pale w-full"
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
                            className="h-14 flex items-center p-4 gap-4 rounded border border-text/5 hover:bg-pale w-full"
                        >
                            <PencilIcon size={16} weight="fill" />
                            Edit
                        </button>
                    }

                    {onDelete && (
                        <button
                            type="button"
                            onClick={() => {
                                onDelete?.()
                                setOpen(false)
                            }}
                            className="h-14 flex items-center p-4 gap-4 rounded border border-text/5 hover:bg-pale w-full"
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

const PaginationControls = ({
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
        <div className="flex items-center justify-between pt-4 mt-2 border-t border-text/10 w-full">
            <div className="text-sm text-text/50">
                {rangeLabel ?? `Page ${currentPage} of ${totalPages}`}
            </div>

            <div className="flex items-center gap-2">
                <button
                    type="button"
                    onClick={() => hasPrev && onPageChange(currentPage - 1)}
                    disabled={!hasPrev}
                    aria-label="Previous page"
                    className="h-8 w-8 flex items-center justify-center rounded border border-text/10 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-pale enabled:hover:bg-pale"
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
                    className="h-8 w-8 flex items-center justify-center rounded border border-text/10 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-pale enabled:hover:bg-pale"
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
    renderRowActions,
    CheckboxComponent = Checkbox,
    SwitchComponent = Switch,
    onSelectionChange,
    pagination,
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

    const excludeColumnsKey = excludeColumns.join(",")

    const columns = useMemo(
        () =>
            rows.length > 0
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

    if (data?.length === 0) {
        return <Empty />
    }

    return (
        <div className="w-full">
            <div className="overflow-x-auto w-full">
                <div
                    className="min-w-full"
                    style={{ minWidth: `${visibleColumns.length * 140 + 64}px` }}
                >
                    {/* Header */}
                    <div className="flex pb-2 mb-2 border-b border-text/10 items-center w-full">
                        <div className="w-8 shrink-0 flex items-center justify-center">
                            <CheckboxComponent
                                checked={allSelected}
                                indeterminate={someSelected}
                                onChange={toggleAll}
                                aria-label="Select all rows"
                            />
                        </div>

                        <List
                            className="flex flex-1 items-center w-full"
                            items={visibleColumns}
                            render={(column, index) => (
                                <div
                                    className="flex-1 min-w-[120px]"
                                    key={index}
                                >
                                    {overrides?.[column]?.label ??
                                        String(column)}
                                </div>
                            )}
                        />

                        {renderRowActions && (
                            <div className="w-8 shrink-0" />
                        )}
                    </div>

                    {/* Rows */}
                    <List
                        className="flex flex-col"
                        items={rows}
                        render={(row, rowIndex) => (
                            <div
                                className={`flex items-center w-full py-2 ${rowIndex <
                                    rows.length - 1
                                    ? "border-b border-text/10"
                                    : ""
                                    }`}
                                key={rowIndex}
                            >
                                {/* Selection */}
                                <div className="w-8 shrink-0 flex items-center justify-center">
                                    <CheckboxComponent
                                        checked={selected.has(
                                            rowIndex
                                        )}
                                        onChange={() =>
                                            toggleRow(
                                                rowIndex
                                            )
                                        }
                                        aria-label={`Select row ${rowIndex + 1
                                            }`}
                                    />
                                </div>

                                {/* Columns */}
                                <List
                                    className="flex flex-1 items-center w-full"
                                    items={visibleColumns}
                                    render={(
                                        column,
                                        columnIndex
                                    ) => {
                                        const override =
                                            overrides?.[
                                            column
                                            ]

                                        const value =
                                            row[column]

                                        if (
                                            override?.render
                                        ) {
                                            return (
                                                <div
                                                    className="flex-1 min-w-[120px]"
                                                    key={
                                                        columnIndex
                                                    }
                                                >
                                                    {override.render(
                                                        value,
                                                        row
                                                    )}
                                                </div>
                                            )
                                        }

                                        if (
                                            typeof value ===
                                            "boolean"
                                        ) {
                                            return (
                                                <div
                                                    className="flex-1 min-w-[120px]"
                                                    key={
                                                        columnIndex
                                                    }
                                                >
                                                    <SwitchComponent
                                                        checked={
                                                            value
                                                        }
                                                        onChange={() => { }}
                                                        aria-label={String(
                                                            column
                                                        )}
                                                    />
                                                </div>
                                            )
                                        }

                                        return (
                                            <div
                                                className="flex-1 min-w-[120px]"
                                                key={
                                                    columnIndex
                                                }
                                            >
                                                {String(
                                                    value
                                                )}
                                            </div>
                                        )
                                    }}
                                />

                                {/* Row Actions */}
                                {renderRowActions && (
                                    <div className="w-8 shrink-0 flex items-center justify-center">
                                        {renderRowActions(
                                            row,
                                            rowIndex
                                        )}
                                    </div>
                                )}
                            </div>
                        )}
                    />
                </div>
            </div>

            {/* Pagination */}
            {pagination && pagination.totalPages > 1 && (
                <PaginationControls
                    {...pagination}
                    pageSize={pagination.pageSize ?? 10}
                />
            )}
        </div>
    )
}

export default Table