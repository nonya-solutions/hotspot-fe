const digits = (s: string) => s.replace(/\D/g, "")

/**
 * Whether any of the values contains the search text, whatever the case.
 * Phone numbers also match when typed with spaces or a leading 0.
 */
export const matches = (search: string, ...values: (string | number | null | undefined)[]): boolean => {
    const q = search.trim().toLowerCase()
    if (!q) return true
    const number = /^[\d\s+()-]+$/.test(q) ? digits(q).replace(/^0+/, "") : ""
    return values.some(v => {
        const s = String(v ?? "").toLowerCase()
        return s.includes(q) || (number.length >= 3 && digits(s).includes(number))
    })
}
