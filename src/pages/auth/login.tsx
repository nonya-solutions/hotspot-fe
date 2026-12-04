import { useState } from "react"
import { Link, useNavigate } from "react-router"
import { Post } from "../../api/index"
import Loader from "../../components/Loader"
import { useAuthStore } from "../../store/auth"
import { User } from "../admin/users"
import { notifyError } from "../../utils/notify"
import GoogleSignIn from "../../components/GoogleSignIn"
import ForgotPasswordModal from "../../components/ForgotPasswordModal"
import { AuthField, AuthLayout, OrDivider } from "../../components/AuthLayout"
import { EnvelopeSimpleIcon, LockSimpleIcon } from "@phosphor-icons/react"

interface LoginRequest {
    email: string
    password: string
}

interface LoginResponse {
    token: string
    /** Access token expiry, unix seconds. */
    expiresAt?: number
    user: User
}

const Login = () => {
    const navigate = useNavigate()

    const [email, setEmail] = useState("")
    const [password, setPassword] = useState("")
    const [loading, setLoading] = useState(false)
    const [forgotOpen, setForgotOpen] = useState(false)
    const { setAuth } = useAuthStore()

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()

        if (!email || !password) {
            notifyError("Please enter your email and password.")
            return
        }

        setLoading(true)
        try {
            const res = await Post<LoginResponse, LoginRequest>("auth/login", {
                email,
                password,
            })

            if (res.status >= 400) {
                notifyError(res.msg || "Invalid email or password")
                return
            }

            setAuth(res.data.token, res.data.user, res.data.expiresAt)
            navigate("/app")
        } catch {
            /* network errors are already shown as a toast by the API client */
        } finally {
            setLoading(false)
        }
    }

    return (
        <AuthLayout image="/auth/login.jpg" title="Welcome back" subtitle="Sign in to manage your hotspots.">
            <GoogleSignIn />

            <OrDivider label="or with email" />

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                <AuthField
                    label="Email"
                    type="email"
                    icon={<EnvelopeSimpleIcon size={18} />}
                    value={email}
                    onChange={setEmail}
                    placeholder="you@business.com"
                    autoComplete="email"
                />
                <AuthField
                    label="Password"
                    type="password"
                    icon={<LockSimpleIcon size={18} />}
                    value={password}
                    onChange={setPassword}
                    placeholder="Your password"
                    autoComplete="current-password"
                    trailing={
                        <button type="button" onClick={e => { e.preventDefault(); setForgotOpen(true) }} className="text-xs font-normal text-primary hover:underline">
                            Forgot password?
                        </button>
                    }
                />

                <button
                    type="submit"
                    disabled={loading}
                    className="mt-2 h-12 w-full rounded-lg bg-primary font-semibold text-white transition hover:brightness-110 disabled:opacity-60"
                >
                    <Loader loading={loading}>Sign in</Loader>
                </button>
            </form>

            <p className="text-center text-sm text-text/55">
                New to NonyFi?{" "}
                <Link className="font-medium text-primary hover:underline" to="/auth/signup">Create an account</Link>
            </p>

            <ForgotPasswordModal open={forgotOpen} onClose={() => setForgotOpen(false)} email={email} />
        </AuthLayout>
    )
}

export default Login
