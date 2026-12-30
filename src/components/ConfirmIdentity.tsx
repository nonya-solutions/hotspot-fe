import { useEffect, useRef, useState } from "react"
import { LockSimpleIcon } from "@phosphor-icons/react"
import GoogleIcon from "../assets/google.svg"
import Modal from "./Modal"
import { AuthField } from "./AuthLayout"
import { GOOGLE_CLIENT_ID, loadGsi, TokenClient } from "./GoogleSignIn"
import { Post } from "../api"
import { ConfirmMethods, useConfirmPrompt } from "../api/confirm"
import { useAuthStore } from "../store/auth"

type Proof = { password: string } | { accessToken: string }

const Form = ({ methods, done }: { methods: ConfirmMethods; done: (token: string | null) => void }) => {
    const email = useAuthStore(s => s.user?.email)
    const [password, setPassword] = useState("")
    const [busy, setBusy] = useState<"password" | "google" | null>(null)
    const [error, setError] = useState("")
    const [googleReady, setGoogleReady] = useState(false)
    const google = useRef<TokenClient | null>(null)

    const send = async (kind: "password" | "google", proof: Proof) => {
        setBusy(kind)
        setError("")
        try {
            const res = await Post<{ token: string }, Proof>("auth/confirm", proof, { silent: true, retries: 0 })
            if (res.status < 400 && res.data?.token) return done(res.data.token)
            setError(res.msg || "That didn't work. Try again.")
            setPassword("")
        } catch (e) {
            setError(e instanceof Error ? e.message : "That didn't work. Try again.")
        }
        setBusy(null)
    }
    // Google keeps the first callback it was given; always call the latest.
    const sendRef = useRef(send)
    sendRef.current = send

    // Loaded up front: the popup must open directly from the click.
    useEffect(() => {
        if (!methods.google) return
        if (!GOOGLE_CLIENT_ID) return setError("Google sign-in isn't set up on this site.")
        let gone = false
        loadGsi()
            .then(g => {
                if (gone) return
                google.current = g.accounts.oauth2.initTokenClient({
                    client_id: GOOGLE_CLIENT_ID,
                    scope: "openid email profile",
                    login_hint: email,
                    callback: ({ access_token }) => {
                        if (gone) return
                        if (access_token) void sendRef.current("google", { accessToken: access_token })
                        else setBusy(null)
                    },
                    // Popup closed or blocked.
                    error_callback: e => {
                        if (gone) return
                        setBusy(null)
                        if (e.type === "popup_failed_to_open") setError("Your browser blocked Google's window. Allow pop-ups for this site and try again.")
                    },
                })
                setGoogleReady(true)
            })
            .catch(() => { if (!gone && !methods.password) setError("Google couldn't load. Check your connection or ad blocker, then try again.") })
        return () => { gone = true }
    }, [methods.google, methods.password, email])

    return (
        <form
            onSubmit={e => { e.preventDefault(); if (password && !busy) void send("password", { password }) }}
            className="flex flex-col gap-4"
        >
            <div>
                <h3 className="text-lg font-semibold">Confirm it's you</h3>
                <p className="text-sm text-text/60">
                    {methods.password ? "Enter your password to continue." : "Sign in with Google again to continue."}
                    {email ? ` You're signed in as ${email}.` : ""}
                </p>
            </div>

            {methods.password && (
                <AuthField label="Password" type="password" icon={<LockSimpleIcon size={18} />} value={password} onChange={setPassword} autoComplete="current-password" autoFocus />
            )}
            {error && <p role="alert" className="text-sm text-danger">{error}</p>}

            <div className="flex flex-wrap justify-end gap-3">
                <button type="button" onClick={() => done(null)} disabled={busy !== null} className="h-11 px-5 rounded-lg bg-text/[0.04] disabled:opacity-50">
                    Cancel
                </button>
                {methods.google && (
                    <button
                        type="button"
                        onClick={() => { setBusy("google"); setError(""); google.current?.requestAccessToken({ prompt: "select_account" }) }}
                        disabled={!googleReady || busy !== null}
                        className="h-11 px-5 rounded-lg bg-field flex items-center gap-2.5 font-medium disabled:opacity-50"
                    >
                        <img src={GoogleIcon} className="h-4 w-4" alt="" />
                        {busy === "google" ? "Waiting for Google…" : "Use Google"}
                    </button>
                )}
                {methods.password && (
                    <button type="submit" disabled={!password || busy !== null} className="h-11 px-5 rounded-lg bg-primary text-paper disabled:opacity-50">
                        {busy === "password" ? "Checking…" : "Continue"}
                    </button>
                )}
            </div>
        </form>
    )
}

/** Mounted once in App; opens whenever the API asks who is there. */
const ConfirmIdentity = () => {
    const prompt = useConfirmPrompt(s => s.prompt)
    return (
        <Modal open={prompt !== null}>
            {prompt && <Form methods={prompt.methods} done={prompt.done} />}
        </Modal>
    )
}

export default ConfirmIdentity
