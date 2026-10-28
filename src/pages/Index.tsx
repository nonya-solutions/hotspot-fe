
import { Navigate } from "react-router"
import { useAuthStore } from "../store/auth"


const Index = () => {
    const { token } = useAuthStore()
    return <Navigate to={token ? "/admin" : "auth/login"} />
}

export default Index