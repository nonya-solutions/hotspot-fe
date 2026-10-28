import { HardDrives } from "@phosphor-icons/react"

export default function UsageAnalyticsOverview() {
    return (
        <div className="flex flex-col items-center justify-center gap-4 py-24 text-center">
            <div className="w-12 h-12 rounded-xl bg-pale flex items-center justify-center border border-text/10 text-text/40">
                <HardDrives size={24} weight="fill" />
            </div>
            <div>
                <h2 className="text-lg font-semibold">Usage Analytics</h2>
                <p className="text-sm text-text/40 mt-1">Coming soon — usage data will appear here once the analytics module is available.</p>
            </div>
        </div>
    )
}
