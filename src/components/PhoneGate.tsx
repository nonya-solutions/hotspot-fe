import { useState } from "react"
import { useLocation } from "react-router"
import Modal from "./Modal"
import PhoneField, { isValidPhone } from "./PhoneField"
import { Put } from "../api"
import { toE164 } from "../api/payment"
import { useAuthStore } from "../store/auth"
import { notifySuccess } from "../utils/notify"

/**
 * Whether the signed-in person still has to give us a phone number. Codes
 * and alerts may go there. A session saved before the API sent phones has
 * none at all (undefined): it is known after the next token renewal.
 */
export const useNeedsPhone = () =>
    useAuthStore(s => Boolean(s.token && s.user && !s.home && !s.user.mustChangePassword && s.user.phone !== undefined && !isValidPhone(toE164(s.user.phone))))

/** Asks everyone without a phone number for one, before they go on. */
const PhoneGate = () => {
    const needed = useNeedsPhone()
    const { pathname } = useLocation()
    const logout = useAuthStore(s => s.logout)
    const [phone, setPhone] = useState("")
    const [busy, setBusy] = useState(false)
    const open = needed && /^\/(admin|agent|super)(\/|$)/.test(pathname)

    const save = async (e: React.FormEvent) => {
        e.preventDefault()
        if (busy || !isValidPhone(phone)) return
        setBusy(true)
        try {
            // The API asks to confirm it's them first (api/confirm.ts).
            const res = await Put<{ phone: string }, { phone: string }>("auth/phone", { phone })
            if (res.status >= 400) return
            const { user, setUser } = useAuthStore.getState()
            if (user) setUser({ ...user, phone: res.data.phone })
            setPhone("")
            notifySuccess("Phone number saved")
        } catch {
            /* shown by the API client */
        } finally {
            setBusy(false)
        }
    }

    return (
        <Modal open={open}>
            <form onSubmit={save} className="flex flex-col gap-5">
                <div>
                    <h3 className="text-lg font-semibold">Add your phone number</h3>
                    <p className="text-sm text-text/60">
                        We use it to send codes if you forget your password, and to warn you about changes to your account. You'll confirm it's you after saving.
                    </p>
                </div>
                <PhoneField label="Phone number" value={phone} onChange={setPhone} disabled={busy} />
                <div className="flex flex-wrap justify-end gap-3">
                    <button type="button" onClick={logout} disabled={busy} className="h-11 px-5 rounded-lg bg-text/[0.06] disabled:opacity-50">Log out</button>
                    <button type="submit" disabled={busy || !isValidPhone(phone)} className="h-11 px-5 rounded-lg bg-primary text-paper disabled:opacity-50">
                        {busy ? "Saving…" : "Save"}
                    </button>
                </div>
            </form>
        </Modal>
    )
}

export default PhoneGate
