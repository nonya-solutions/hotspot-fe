export function printReceipt(title: string, data: object | null) {
    const win = window.open("", "_blank", "width=420,height=600")
    if (!win || !data) return
    const rows = Object.entries(data as Record<string, unknown>)
        .map(([k, v]) => `<tr><td style="padding:4px 8px;font-weight:600">${k}</td><td style="padding:4px 8px">${v ?? ""}</td></tr>`)
        .join("")
    win.document.write(`
        <html><head><title>${title}</title></head><body style="font-family:sans-serif;padding:16px">
        <h2 style="margin:0 0 12px">${title}</h2>
        <table style="width:100%;border-collapse:collapse">${rows}</table>
        <script>window.onload=()=>{window.print();}</script>
        </body></html>
    `)
    win.document.close()
}