import { useRef, useState } from "react"
import Avatar from "./Avatar"
import { DeleteReq, Put } from "../api"
import { useAuthStore } from "../store/auth"
import { notifyError, notifySuccess } from "../utils/notify"
import { shrinkPhoto } from "../utils/photo"

/** The signed-in person's photo, with buttons to change or remove it. */
const PhotoSetting = () => {
    const photo = useAuthStore(s => s.user?.photo)
    const [busy, setBusy] = useState(false)
    const input = useRef<HTMLInputElement>(null)

    const apply = (saved: string, msg: string) => {
        const { user, setUser } = useAuthStore.getState()
        if (user) setUser({ ...user, photo: saved })
        notifySuccess(msg)
    }

    const change = async (file: File) => {
        setBusy(true)
        try {
            let image: string
            try {
                image = await shrinkPhoto(file)
            } catch (e) {
                notifyError(e instanceof Error ? e.message : "This picture can't be used.")
                return
            }
            const res = await Put<{ photo: string }, { image: string }>("auth/photo", { image })
            if (res.status < 400) apply(res.data.photo, "Photo saved")
        } catch {
            /* shown by the API client */
        } finally {
            setBusy(false)
        }
    }

    const remove = async () => {
        setBusy(true)
        try {
            const res = await DeleteReq<{ photo: string }>("auth/photo")
            if (res.status < 400) apply("", "Photo removed")
        } catch {
            /* shown by the API client */
        } finally {
            setBusy(false)
        }
    }

    return (
        <div className="flex flex-col items-start sm:items-center gap-3 shrink-0">
            <Avatar variant="lg" />
            <input
                ref={input}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={e => {
                    const file = e.target.files?.[0]
                    // Lets the same picture be chosen again.
                    e.target.value = ""
                    if (file) void change(file)
                }}
            />
            <div className="flex gap-2">
                <button type="button" onClick={() => input.current?.click()} disabled={busy} className="h-9 px-3 rounded-lg text-sm bg-text/[0.06] disabled:opacity-50">
                    {busy ? "Saving…" : photo ? "Change photo" : "Add photo"}
                </button>
                {photo && (
                    <button type="button" onClick={remove} disabled={busy} className="h-9 px-3 rounded-lg text-sm text-danger bg-danger/10 disabled:opacity-50">
                        Remove
                    </button>
                )}
            </div>
        </div>
    )
}

export default PhotoSetting
