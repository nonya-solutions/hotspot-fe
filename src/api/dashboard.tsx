import { Post } from "."
import { Amount } from "../components/core"
import { Sale } from "../pages/admin/sales"

export interface DashboardRequest {
    start?: string
    end?: string
    channel?: string
}

export interface OverviewDataPoint {
    date: string
    commission: number
    proceeds: number
    gross: number
}

interface sales {
    mm: Amount
    v: Amount
    /** What the platform took from both. */
    fees?: Amount
}

interface SystemInsights {
    active: string
    cpu: string
    dataUsage: string
}

export interface DashboardResponse {
    overviewData: OverviewDataPoint[]
    sales: sales
    balance: Amount
    recentSales: Sale[]
    systemInsight: SystemInsights
}

export const getDashboard = (r: DashboardRequest) => Post<DashboardResponse, DashboardRequest>("dashboard", r)
