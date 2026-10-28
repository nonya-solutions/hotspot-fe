export interface StatusPillProps {
    status: string
    tone?: "positive" | "neutral" | "warning"
}

const TONE_CLASSES: Record<NonNullable<StatusPillProps["tone"]>, string> = {
    positive: "bg-green-500/10 text-green-500",
    neutral: "bg-text/10 text-text/60",
    warning: "bg-amber-500/10 text-amber-500",
}

const StatusPill = ({ status, tone = "neutral" }: StatusPillProps) => {
    return (
        <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs capitalize ${TONE_CLASSES[tone]}`}>
            {status}
        </span>
    )
}

export default StatusPill