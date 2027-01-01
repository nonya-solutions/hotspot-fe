import { useState } from "react"
import { Link, useNavigate } from "react-router"
import { Post } from "../../api/index"
import { useAuthStore } from "../../store/auth"
import { User } from "../admin/users"
import Loader from "../../components/Loader"
import { notifyError } from "../../utils/notify"
import PhoneField, { isValidPhone } from "../../components/PhoneField"
import GoogleSignIn from "../../components/GoogleSignIn"
import { AuthField, AuthLayout, OrDivider } from "../../components/AuthLayout"
import { EnvelopeSimpleIcon, LockSimpleIcon, UserIcon } from "@phosphor-icons/react"

interface SignupRequest {
    name: string
    email: string
    phone: string
    password: string
}

interface SignupResponse {
    token: string
    user: User
}

const Signup = () => {
    const navigate = useNavigate()

    const [name, setName] = useState("")
    // Prefilled from the landing page's "Enter your email" field.
    const [email, setEmail] = useState(() => new URLSearchParams(window.location.search).get("email") ?? "")
    const [phone, setPhone] = useState("")
    const [password, setPassword] = useState("")
    const [loading, setLoading] = useState(false)
    const { setAuth } = useAuthStore()

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()

        if (!name || !email || !password) {
            notifyError("Please fill in your name, email and password.")
            return
        }
        if (!isValidPhone(phone)) {
            notifyError("Enter a valid phone number.")
            return
        }

        setLoading(true)
        try {
            const res = await Post<SignupResponse, SignupRequest>("auth/signup", {
                name,
                email,
                phone,
                password,
            })

            if (res.status >= 400) {
                notifyError(res.msg || "Failed to create account")
                return
            }

            setAuth(res?.data?.token, res?.data?.user as User, (res?.data as { expiresAt?: number })?.expiresAt)
            navigate("/app")
        } catch {
            /* network errors are already shown as a toast by the API client */
        } finally {
            setLoading(false)
        }
    }

    return (
        <AuthLayout image="/auth/signup.webp" title="Create your account" subtitle="Start selling WiFi in minutes.">
            <GoogleSignIn text="signup_with" />

            <OrDivider label="or with email" />

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                <AuthField
                    label="Full name"
                    icon={<UserIcon size={18} />}
                    value={name}
                    onChange={setName}
                    placeholder="Jane Doe"
                    autoComplete="name"
                />
                <AuthField
                    label="Email"
                    type="email"
                    icon={<EnvelopeSimpleIcon size={18} />}
                    value={email}
                    onChange={setEmail}
                    placeholder="you@business.com"
                    autoComplete="email"
                />
                <PhoneField look="auth" label="Phone number" value={phone} onChange={setPhone} />
                <AuthField
                    label="Password"
                    type="password"
                    icon={<LockSimpleIcon size={18} />}
                    value={password}
                    onChange={setPassword}
                    placeholder="At least 8 characters"
                    autoComplete="new-password"
                />

                <button
                    type="submit"
                    disabled={loading}
                    className="mt-2 h-12 w-full rounded-lg bg-primary font-semibold text-white transition hover:brightness-110 disabled:opacity-60"
                >
                    <Loader loading={loading}>Create account</Loader>
                </button>

                <p className="text-center text-xs leading-5 text-text/45">
                    By creating an account you agree to our{" "}
                    <Link to="/terms" className="underline hover:text-text">Terms of Service</Link> and{" "}
                    <Link to="/privacy" className="underline hover:text-text">Privacy Policy</Link>.
                </p>
            </form>

            <p className="text-center text-sm text-text/55">
                Already have an account?{" "}
                <Link className="font-medium text-primary hover:underline" to="/auth/login">Sign in</Link>
            </p>
        </AuthLayout>
    )
}

export default Signup
