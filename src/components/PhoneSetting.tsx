import { useState } from "react"
import { PhoneIcon } from "@phosphor-icons/react"
import { formatPhoneNumber } from "react-phone-number-input"
import Modal from "./Modal"
import PhoneField, { isValidPhone } from "./PhoneField"
import { Put } from "../api"
import { toE164 } from "../api/payment"
import { useAuthStore } from "../store/auth"
import { notifySuccess } from "../utils/notify"

/** The signed-in person's own number, with a way to change it. */
const PhoneSetting = () => {
    const { user, setUser } = useAuthStore()
    const [open, setOpen] = useState(false)
    const [phone, setPhone] = useState("")
    const [busy, setBusy] = useState(false)

    const save = async () => {
        setBusy(true)
        try {
            // The API asks to confirm it's them first (api/confirm.ts).
            const res = await Put<{ phone: string }, { phone: string }>("auth/phone", { phone })
            if (res.status >= 400) return
            const now = useAuthStore.getState().user
            if (now) setUser({ ...now, phone: res.data.phone })
            notifySuccess("Phone number saved")
            setOpen(false)
        } catch {
            /* shown by the API client */
        } finally {
            setBusy(false)
        }
    }

    return (
        <div className="flex items-center gap-3 py-3">
            <span className="text-text/40 shrink-0"><PhoneIcon size={16} /></span>
            <span className="text-sm text-text/50 w-28 shrink-0">Phone</span>
            <span className={`text-sm min-w-0 flex-1 text-right sm:text-left break-words ${user?.phone ? "" : "text-text/30"}`}>
                {user?.phone ? formatPhoneNumber(toE164(user.phone)) || user.phone : "Not set"}
            </span>
            <button
                type="button"
                onClick={() => { setPhone(user?.phone ? toE164(user.phone) : ""); setOpen(true) }}
                className="h-9 px-3 rounded-lg text-sm bg-text/[0.06] shrink-0"
            >
                {user?.phone ? "Change" : "Add"}
            </button>

            <Modal
                open={open}
                onClose={busy ? undefined : () => setOpen(false)}
                actions={
                    <>
                        <button type="button" onClick={() => setOpen(false)} disabled={busy} className="h-11 px-5 rounded-lg bg-text/[0.06] disabled:opacity-50">Cancel</button>
                        <button type="button" onClick={save} disabled={busy || !isValidPhone(phone)} className="h-11 px-5 rounded-lg bg-primary text-paper disabled:opacity-50">
                            {busy ? "Saving…" : "Save"}
                        </button>
                    </>
                }
            >
                <div className="flex flex-col gap-4">
                    <div>
                        <h3 className="text-lg font-semibold">Your phone number</h3>
                        <p className="text-sm text-text/60">Filled in for you on top-ups, payouts and withdrawals. You can still change it each time.</p>
                    </div>
                    <PhoneField label="Phone number" value={phone} onChange={setPhone} />
                </div>
            </Modal>
        </div>
    )
}

export default PhoneSetting
