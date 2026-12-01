/** Human-readable sizes and durations shared by the router pages. */

export const formatBytes = (bytes: number) => {
    if (bytes >= 1_073_741_824) return `${(bytes / 1_073_741_824).toFixed(2)} GB`
    if (bytes >= 1_048_576) return `${(bytes / 1_048_576).toFixed(2)} MB`
    if (bytes >= 1_024) return `${(bytes / 1_024).toFixed(1)} KB`
    return `${Math.round(bytes)} B`
}

export const formatUptime = (seconds: number) => {
    if (!seconds) return "—"
    const d = Math.floor(seconds / 86400)
    const h = Math.floor((seconds % 86400) / 3600)
    const m = Math.floor((seconds % 3600) / 60)
    const s = Math.floor(seconds % 60)
    if (d > 0) return `${d}d ${h}h ${m}m`
    if (h > 0) return `${h}h ${m}m ${s}s`
    if (m > 0) return `${m}m ${s}s`
    return `${s}s`
}
