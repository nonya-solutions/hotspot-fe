export function exportToCSV<T extends object>(rows: T[], filename: string) {
    if (!rows || rows.length === 0) return
    const headers = Object.keys(rows[0])
    const escape = (value: unknown) => {
        if (value === null || value === undefined) return ""
        const str = typeof value === "object" ? JSON.stringify(value) : String(value)
        if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`
        return str
    }
    const lines = [headers.join(",")]
    for (const row of rows) {
        const record = row as Record<string, unknown>
        lines.push(headers.map((h) => escape(record[h])).join(","))
    }
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.setAttribute("download", filename)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
}