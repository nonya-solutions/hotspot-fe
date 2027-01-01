/**
 * True on phones and computers, or connections, that struggle with heavy
 * screens: little memory, few processor cores, data saver, or 3G and below.
 * Browsers that don't say (Safari, Firefox) count as capable.
 */
export const lite = (() => {
    if (typeof navigator === "undefined") return false
    const n = navigator as Navigator & {
        deviceMemory?: number
        connection?: { saveData?: boolean; effectiveType?: string }
    }
    return Boolean(n.connection?.saveData)
        || /(^|-)[23]g$/.test(n.connection?.effectiveType ?? "")
        || (n.deviceMemory ?? 8) <= 2
        || (n.hardwareConcurrency ?? 8) <= 2
})()
