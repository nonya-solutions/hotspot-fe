import { ReactNode } from "react"

export interface StatCardI {
    icon: ReactNode
    label: string
    title?: string
    caption?: string | ReactNode
}

const StatCard = ({ icon, label, title, caption }: StatCardI) => {
    return (
        <div className="flex-1 min-w-0 sm:min-w-[180px] rounded-lg border border-text/10 bg-paper p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-sm text-text/50">{label}</span>
                <div className="w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    {icon}
                </div>
            </div>
            {title && <div className="text-2xl font-semibold leading-none">{title}</div>}
            <div className="text-xs text-text/40">{caption}</div>
        </div>
    )
}

export default StatCard