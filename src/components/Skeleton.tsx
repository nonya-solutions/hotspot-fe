/**
 * Loading placeholders. Every screen shows the shape of what is coming
 * (rows, cards, lines) instead of "Loading…" text, so content settles
 * into place without the layout jumping.
 */
export const Skeleton = ({ className = "", style }: { className?: string; style?: React.CSSProperties }) => (
    <div aria-hidden className={`animate-pulse bg-text/[0.10] rounded-lg ${className}`} style={style} />
)

/** A list of items: avatar/icon, title and a shorter line. */
export const SkeletonList = ({ rows = 4, className = "" }: { rows?: number; className?: string }) => (
    <div role="status" aria-label="Loading" className={`flex flex-col gap-4 ${className}`}>
        {Array.from({ length: rows }).map((_, i) => (
            <div key={i} className="flex items-center gap-3">
                <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
                <div className="flex-1 flex flex-col gap-2">
                    <Skeleton className="h-3.5 w-2/3" />
                    <Skeleton className="h-3 w-1/3" />
                </div>
            </div>
        ))}
    </div>
)

/** A settings-style form: label + field pairs. */
export const SkeletonForm = ({ fields = 4 }: { fields?: number }) => (
    <div role="status" aria-label="Loading" className="flex flex-col gap-5">
        {Array.from({ length: fields }).map((_, i) => (
            <div key={i} className="flex flex-col gap-2">
                <Skeleton className="h-3 w-32" />
                <Skeleton className="h-11 w-full" />
            </div>
        ))}
    </div>
)

/** A chart: axis lines and bars of varying height, sized like the chart it stands in for. */
export const SkeletonChart = ({ height = 220, bars = 7 }: { height?: number | string; bars?: number }) => (
    <div role="status" aria-label="Loading" className="w-full flex items-end gap-2 pl-3 border-l border-b border-text/20" style={{ height }}>
        {Array.from({ length: bars }).map((_, i) => (
            <div key={i} aria-hidden className="flex-1 animate-pulse rounded-t-md bg-text/[0.12]" style={{ height: `${30 + ((i * 37) % 60)}%` }} />
        ))}
    </div>
)

export default Skeleton
