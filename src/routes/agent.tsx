import { lazyPage, preloadCurrent } from "../utils/lazyPage"
import { Navigate, Route, Routes, useLocation } from "react-router"
import AgentLayout from "../components/AgentLayout"
import { useAuthStore } from "../store/auth"
import { AGENT_ROLE, MANAGER_ROLE } from "../api/agent"

const AgentSales = lazyPage(() => import("../pages/agent/sales"))
const AgentVouchers = lazyPage(() => import("../pages/agent/vouchers"))
const AgentAccount = lazyPage(() => import("../pages/agent/account"))
preloadCurrent({ "": AgentSales, vouchers: AgentVouchers, account: AgentAccount })

const Agent = () => {
    const { token, user } = useAuthStore()
    const { pathname } = useLocation()
    if (!token) return <Navigate to="/auth/login" replace />
    if (user?.mustChangePassword) return <Navigate to="/auth/password" replace />
    // Hotspot Managers have the same pages inside their own dashboard; links
    // here (notifications, "Vouchers with you") lead there.
    if (user?.role === MANAGER_ROLE) return <Navigate to={pathname.startsWith("/agent/vouchers") ? "/admin/my-vouchers" : "/admin/my-sales"} replace />
    if (user && user.role !== AGENT_ROLE) return <Navigate to="/app" replace />

    return (
        <AgentLayout>
            <Routes>
                <Route path="/" Component={AgentSales} />
                <Route path="/sales" element={<Navigate to="/agent" replace />} />
                <Route path="/vouchers" Component={AgentVouchers} />
                <Route path="/account" Component={AgentAccount} />
                <Route path="*" element={<Navigate to="/agent" replace />} />
            </Routes>
        </AgentLayout>
    )
}

export default Agent
