import { useState } from "react"
import { LockSimpleIcon } from "@phosphor-icons/react"
import { AuthField } from "./AuthLayout"
import Loader from "./Loader"
import { agentApi } from "../api/agent"
import { useAuthStore } from "../store/auth"
import { notifyError, notifySuccess } from "../utils/notify"

/**
 * Set a new password. When `forced` (first sign-in with a temporary
 * password) the current password isn't asked for again.
 */
const ChangePasswordForm = ({ forced, onDone }: { forced?: boolean; onDone?: () => void }) => {
    const { user, setUser, setSession } = useAuthStore()
    const [current, setCurrent] = useState("")
    const [next, setNext] = useState("")
    const [confirm, setConfirm] = useState("")
    const [busy, setBusy] = useState(false)

    const submit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (next.length < 8) return notifyError("Use at least 8 characters.")
        if (next !== confirm) return notifyError("The passwords don't match.")
        if (!forced && !current) return notifyError("Enter your current password.")
        setBusy(true)
        try {
            const res = await agentApi.changePassword({ currentPassword: forced ? undefined : current, newPassword: next })
            if (res.status >= 400) return
            notifySuccess("Password updated - other devices were signed out")
            if (res.data?.token) setSession(res.data.token, res.data.expiresAt)
            if (user) setUser({ ...user, mustChangePassword: false })
            setCurrent("")
            setNext("")
            setConfirm("")
            onDone?.()
        } catch {
            /* shown by the API client */
        } finally {
            setBusy(false)
        }
    }

    return (
        <form onSubmit={submit} className="flex flex-col gap-4">
            {!forced && (
                <AuthField label="Current password" type="password" icon={<LockSimpleIcon size={18} />} value={current} onChange={setCurrent} autoComplete="current-password" />
            )}
            <AuthField label="New password" type="password" icon={<LockSimpleIcon size={18} />} value={next} onChange={setNext} placeholder="At least 8 characters" autoComplete="new-password" />
            <AuthField label="Confirm new password" type="password" icon={<LockSimpleIcon size={18} />} value={confirm} onChange={setConfirm} autoComplete="new-password" />
            <button type="submit" disabled={busy} className="mt-1 h-12 w-full rounded-lg bg-primary font-semibold text-white transition hover:brightness-110 disabled:opacity-60">
                <Loader loading={busy}>Save password</Loader>
            </button>
        </form>
    )
}

export default ChangePasswordForm
