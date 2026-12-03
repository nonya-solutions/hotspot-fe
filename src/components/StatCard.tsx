import { ReactNode } from "react"
import { useNavigate } from "react-router"
import { ArrowUpRightIcon } from "@phosphor-icons/react"

export interface StatCardI {
    icon: ReactNode
    label: string
    title?: string
    caption?: string | ReactNode
    /** When set, clicking the card opens the page with this stat's details. */
    to?: string
}

/**
 * Summary card. Clickable cards keep exactly the same layout as plain
 * ones; the only additions are hover/focus states and a small corner
 * arrow overlaid on top, so nothing inside the card moves.
 */
const StatCard = ({ icon, label, title, caption, to }: StatCardI) => {
    const navigate = useNavigate()
    const go = to ? () => navigate(to) : undefined

    return (
        <div
            role={to ? "link" : undefined}
            tabIndex={to ? 0 : undefined}
            onClick={go}
            onKeyDown={to ? e => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), go!()) : undefined}
            className={`relative flex-1 min-w-[calc(50%-0.375rem)] sm:min-w-[180px] rounded-xl bg-pale p-4 sm:p-5 flex flex-col gap-2 sm:gap-3 ${to ? "group cursor-pointer transition-colors hover:bg-primary/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40" : ""}`}
        >
            <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-sm text-text/50">{label}</span>
                <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    {icon}
                </div>
            </div>
            {title && <div className="text-lg sm:text-2xl font-semibold leading-none break-words">{title}</div>}
            <div className="text-xs text-text/40">{caption}</div>

            {to && (
                <ArrowUpRightIcon
                    size={12}
                    weight="bold"
                    aria-hidden
                    className="pointer-events-none absolute bottom-2 right-2 text-text/0 transition-colors group-hover:text-primary group-focus-visible:text-primary"
                />
            )}
        </div>
    )
}

export default StatCard
