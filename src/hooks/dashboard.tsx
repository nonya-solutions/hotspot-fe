import { useQuery } from "@tanstack/react-query"
import { DashboardRequest, getDashboard } from "../api/dashboard"

const iso = (d?: string) => (d ? d : "")
const useDashboard = (r: DashboardRequest) => {
    return useQuery({
        queryKey: ["dashboard", iso(r.start), iso(r.end), r.channel ?? ""],
        queryFn: async () => {
            const { data } = await getDashboard(r)
            return data
        }
    })
}

export default useDashboard