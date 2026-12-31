import { Navigate } from "react-router"
import { useAuthStore, useVisiting } from "../store/auth"
import { SUPER_ADMIN } from "../components/SuperLayout"
import { AGENT_ROLE, MANAGER_ROLE } from "../api/agent"
import { NEXT_KEY } from "./remote"

const Index = () => {
    const { token, user } = useAuthStore()
    const visiting = useVisiting()
    if (!token) return <Navigate to="/auth/login" replace />
    if (user?.mustChangePassword && !visiting) return <Navigate to="/auth/password" replace />
    if (user?.role === AGENT_ROLE) return <Navigate to="/agent" replace />
    if (user?.role === MANAGER_ROLE) return <Navigate to="/admin/collections" replace />
    // Back to the page that asked for sign-in (same-site paths only).
    const next = visiting ? null : sessionStorage.getItem(NEXT_KEY)
    if (next) {
        sessionStorage.removeItem(NEXT_KEY)
        if (next.startsWith("/") && !next.startsWith("//") && user?.role !== SUPER_ADMIN) return <Navigate to={next} replace />
    }
    return <Navigate to={user?.role === SUPER_ADMIN ? "/super" : "/admin"} replace />
}

export default Index
