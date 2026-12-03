/** Chart series colours (CSS variables defined in index.css). */
export const CHART = {
    primary: "var(--chart-1)",
    cyan: "var(--chart-2)",
    violet: "var(--chart-3)",
    orange: "var(--chart-4)",
    pink: "var(--chart-5)",
    emerald: "var(--chart-6)",
    amber: "var(--chart-7)",
    indigo: "var(--chart-8)",
    track: "var(--chart-track)",
} as const

/** Cycle for charts with one colour per category. */
export const SERIES = [
    CHART.primary, CHART.orange, CHART.violet, CHART.cyan,
    CHART.pink, CHART.amber, CHART.indigo, CHART.emerald,
] as const

export const seriesColor = (i: number) => SERIES[i % SERIES.length]
