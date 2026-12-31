import { useEffect, useState } from "react"
import { Link, useLocation, useNavigate } from "react-router"
import { EnvelopeSimpleIcon, LockSimpleIcon, PasswordIcon } from "@phosphor-icons/react"
import { Post } from "../../api"
import { AuthField, AuthLayout } from "../../components/AuthLayout"
import ForgotPasswordModal from "../../components/ForgotPasswordModal"
import Loader from "../../components/Loader"
import { useAuthStore } from "../../store/auth"
import { notifyError, notifySuccess } from "../../utils/notify"
import type { User } from "../admin/users"

const buttonClass = "mt-2 h-12 w-full rounded-lg bg-primary font-semibold text-white transition hover:brightness-110 disabled:opacity-60"

/**
 * Forgot password: ask for a code (sent by text or email, as the super
 * admin chose), then enter it with a new password. That signs you in here
 * and signs every other device out.
 */
const Forgot = () => {
    const navigate = useNavigate()
    const setAuth = useAuthStore(s => s.setAuth)
    const [email, setEmail] = useState<string>((useLocation().state as { email?: string } | null)?.email ?? "")
    // Set once a code was asked for.
    const [minutes, setMinutes] = useState<number | null>(null)
    const [wait, setWait] = useState(0)
    const [code, setCode] = useState("")
    const [password, setPassword] = useState("")
    const [again, setAgain] = useState("")
    const [busy, setBusy] = useState(false)
    const [help, setHelp] = useState(false)

    useEffect(() => {
        if (wait <= 0) return
        const t = setTimeout(() => setWait(w => w - 1), 1000)
        return () => clearTimeout(t)
    }, [wait])

    const send = async () => {
        if (busy) return
        setBusy(true)
        try {
            const res = await Post<{ minutes: number; resendSeconds: number }, { email: string }>("auth/forgot", { email: email.trim() })
            if (res.status >= 400) return
            notifySuccess(res.msg)
            setMinutes(res.data.minutes)
            setWait(res.data.resendSeconds)
            setCode("")
        } catch {
            /* shown by the API client */
        } finally {
            setBusy(false)
        }
    }

    const reset = async () => {
        if (busy) return
        if (code.length !== 6) return notifyError("Enter the 6-digit code.")
        if (password.length < 8) return notifyError("Use at least 8 characters for your password.")
        if (password !== again) return notifyError("The passwords don't match.")
        setBusy(true)
        try {
            const res = await Post<{ token: string; expiresAt?: number; user: User }, { email: string; code: string; newPassword: string }>(
                "auth/reset", { email: email.trim(), code, newPassword: password })
            if (res.status >= 400) return
            setAuth(res.data.token, res.data.user, res.data.expiresAt)
            notifySuccess("Password changed. Other devices were signed out.")
            navigate("/app", { replace: true })
        } catch {
            /* shown by the API client */
        } finally {
            setBusy(false)
        }
    }

    return (
        <AuthLayout
            image="/auth/login.jpg"
            title={minutes ? "Enter your code" : "Forgot your password?"}
            subtitle={minutes
                ? `If ${email.trim()} has an account, we sent it a code. It works for ${minutes} minutes.`
                : "Enter the email you sign in with and we'll send you a code."}
        >
            {minutes ? (
                <form onSubmit={e => { e.preventDefault(); void reset() }} className="flex flex-col gap-4">
                    <AuthField
                        label="6-digit code"
                        icon={<PasswordIcon size={18} />}
                        value={code}
                        onChange={v => setCode(v.replace(/\D/g, "").slice(0, 6))}
                        placeholder="123456"
                        autoComplete="one-time-code"
                        inputMode="numeric"
                        autoFocus
                        trailing={
                            <button type="button" onClick={e => { e.preventDefault(); void send() }} disabled={wait > 0 || busy} className="text-xs font-normal text-primary hover:underline disabled:text-text/40 disabled:no-underline">
                                {wait > 0 ? `Send again in ${wait}s` : "Send again"}
                            </button>
                        }
                    />
                    <AuthField label="New password" type="password" icon={<LockSimpleIcon size={18} />} value={password} onChange={setPassword} placeholder="At least 8 characters" autoComplete="new-password" />
                    <AuthField label="Confirm new password" type="password" icon={<LockSimpleIcon size={18} />} value={again} onChange={setAgain} autoComplete="new-password" />
                    <button type="submit" disabled={busy} className={buttonClass}>
                        <Loader loading={busy}>Change password</Loader>
                    </button>
                    <p className="text-center text-sm text-text/55">
                        Nothing after a few minutes? Check your texts, email and spam folder.{" "}
                        <button type="button" onClick={() => setMinutes(null)} className="text-primary hover:underline">Use another email</button>
                    </p>
                </form>
            ) : (
                <form onSubmit={e => { e.preventDefault(); void send() }} className="flex flex-col gap-4">
                    <AuthField label="Email" type="email" icon={<EnvelopeSimpleIcon size={18} />} value={email} onChange={setEmail} placeholder="you@business.com" autoComplete="email" autoFocus />
                    <button type="submit" disabled={busy || !email.trim()} className={buttonClass}>
                        <Loader loading={busy}>Send code</Loader>
                    </button>
                </form>
            )}

            <div className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm">
                <Link className="font-medium text-primary hover:underline" to="/auth/login">Back to sign in</Link>
                <button type="button" onClick={() => setHelp(true)} className="text-text/55 hover:text-text">Contact support</button>
            </div>
            <ForgotPasswordModal open={help} onClose={() => setHelp(false)} email={email} />
        </AuthLayout>
    )
}

export default Forgot
