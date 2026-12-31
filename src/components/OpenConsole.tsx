import { useState } from "react"
import { SignInIcon } from "@phosphor-icons/react"
import { Post } from "../api"
import { startVisit } from "../store/auth"
import type { User } from "../pages/admin/users"

/** Takes a super admin into someone's console, to help them. */
const OpenConsole = ({ userId, large }: { userId: number; large?: boolean }) => {
    const [busy, setBusy] = useState(false)

    const open = async (e: React.MouseEvent) => {
        // It sits inside rows that open the details.
        e.stopPropagation()
        setBusy(true)
        try {
            const res = await Post<{ token: string; expiresAt: number; user: User }, object>(`auth/visit/${userId}`, {})
            if (res.status < 400) startVisit(res.data.token, res.data.user, res.data.expiresAt)
        } catch {
            /* shown by the API client */
        } finally {
            setBusy(false)
        }
    }

    return (
        <button
            type="button"
            onClick={open}
            disabled={busy}
            className={`inline-flex items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap disabled:opacity-50 ${large ? "h-11 px-5 bg-primary text-paper" : "h-9 px-3 text-sm bg-primary/10 text-primary hover:bg-primary/15"}`}
        >
            <SignInIcon size={16} /> {busy ? "Opening…" : "Open console"}
        </button>
    )
}

export default OpenConsole
