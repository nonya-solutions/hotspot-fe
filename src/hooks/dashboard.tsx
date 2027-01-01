import { useQuery, useQueryClient } from "@tanstack/react-query"
import { DashboardRequest, DashboardResponse, getDashboard } from "../api/dashboard"

const iso = (d?: string) => (d ? d : "")
const DAY = 24 * 60 * 60_000

const useDashboard = (r: DashboardRequest) => {
    const qc = useQueryClient()
    const start = iso(r.start), end = iso(r.end), channel = r.channel ?? ""
    return useQuery({
        queryKey: ["dashboard", start, end, channel],
        queryFn: async () => {
            const res = await getDashboard(r)
            if (res.status >= 400) throw new Error(res.msg) // already shown by the API client
            return res.data
        },
        // "The last 7 days" is a new question every morning. Until it is
        // answered, show the same range as of the last few days' visit.
        placeholderData: () => {
            if (!start || !end) return undefined
            const from = Date.parse(start), length = Date.parse(end) - from
            return qc.getQueryCache().findAll({ queryKey: ["dashboard"] })
                .filter(q => {
                    const [, s, e, c] = q.queryKey as string[]
                    const behind = from - Date.parse(s)
                    return c === channel && Date.parse(e) - Date.parse(s) === length && behind > 0 && behind <= 3 * DAY
                })
                .sort((a, b) => b.state.dataUpdatedAt - a.state.dataUpdatedAt)[0]?.state.data as DashboardResponse | undefined
        },
    })
}

export default useDashboard
