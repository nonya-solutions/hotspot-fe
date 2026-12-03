import { Navigate } from "react-router"
import { useAuthStore } from "../store/auth"
import { SUPER_ADMIN } from "../components/SuperLayout"

const Index = () => {
    const { token, user } = useAuthStore()
    if (!token) return <Navigate to="/auth/login" replace />
    return <Navigate to={user?.role === SUPER_ADMIN ? "/super" : "/admin"} replace />
}

export default Index
