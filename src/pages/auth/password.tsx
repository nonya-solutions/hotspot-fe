import { Navigate, useNavigate } from "react-router"
import { AuthLayout } from "../../components/AuthLayout"
import ChangePasswordForm from "../../components/ChangePasswordForm"
import { useAuthStore } from "../../store/auth"

/** First sign-in with a temporary password: choose your own. */
const ChoosePassword = () => {
    const navigate = useNavigate()
    const { token, user, logout } = useAuthStore()
    if (!token) return <Navigate to="/auth/login" replace />
    const forced = Boolean(user?.mustChangePassword)

    return (
        <AuthLayout
            image="/auth/login.webp"
            title={forced ? "Choose your password" : "Change password"}
            subtitle={forced ? "You signed in with a temporary password. Pick one only you know." : "Update the password you sign in with."}
        >
            <ChangePasswordForm forced={forced} onDone={() => navigate("/app", { replace: true })} />
            <button
                type="button"
                onClick={() => { logout(); navigate("/auth/login", { replace: true }) }}
                className="text-center text-sm text-text/55 hover:text-text"
            >
                Sign out
            </button>
        </AuthLayout>
    )
}

export default ChoosePassword
