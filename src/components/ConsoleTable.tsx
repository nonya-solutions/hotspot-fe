import type { ReactNode } from "react"
import { SkeletonTable } from "./Skeleton"

export interface ConsoleColumn {
    label: string
    /** Figures line up on the right, under a right-aligned heading. */
    right?: boolean
}

/** The console's desktop table. Rows are <tr>s made of Td cells. */
const ConsoleTable = ({ columns, loading, empty, children }: {
    columns: ConsoleColumn[]
    loading: boolean
    /** Shown instead of rows when there are none. */
    empty?: string
    children: ReactNode
}) => (
    <div className="hidden md:block rounded-xl overflow-x-auto bg-pale">
        <table className="w-full text-sm">
            <thead className="bg-text/[0.04] text-xs text-text/60">
                <tr>
                    {columns.map((c, i) => (
                        <th key={i} scope="col" className={`px-4 py-3 font-medium whitespace-nowrap ${c.right ? "text-right" : "text-left"}`}>{c.label}</th>
                    ))}
                </tr>
            </thead>
            <tbody className="divide-y divide-text/[0.06]">
                {loading && <tr><td colSpan={columns.length} className="p-2"><SkeletonTable rows={5} cols={columns.length} /></td></tr>}
                {!loading && empty && <tr><td colSpan={columns.length} className="px-4 py-10 text-center text-text/40">{empty}</td></tr>}
                {children}
            </tbody>
        </table>
    </div>
)

export const Td = ({ right, className = "", children }: { right?: boolean; className?: string; children?: ReactNode }) => (
    <td className={`px-4 py-3 align-middle whitespace-nowrap ${right ? "text-right tabular-nums" : ""} ${className}`}>{children}</td>
)

export default ConsoleTable
