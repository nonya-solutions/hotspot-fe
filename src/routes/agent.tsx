import { Navigate, Route, Routes } from "react-router"
import AgentLayout from "../components/AgentLayout"
import { useAuthStore } from "../store/auth"
import { AGENT_ROLE } from "../api/agent"
import AgentSales from "../pages/agent/sales"
import AgentAccount from "../pages/agent/account"

const Agent = () => {
    const { token, user } = useAuthStore()
    if (!token) return <Navigate to="/auth/login" replace />
    if (user?.mustChangePassword) return <Navigate to="/auth/password" replace />
    if (user && user.role !== AGENT_ROLE) return <Navigate to="/app" replace />

    return (
        <AgentLayout>
            <Routes>
                <Route path="/" Component={AgentSales} />
                <Route path="/sales" element={<Navigate to="/agent" replace />} />
                <Route path="/account" Component={AgentAccount} />
                <Route path="*" element={<Navigate to="/agent" replace />} />
            </Routes>
        </AgentLayout>
    )
}

export default Agent
