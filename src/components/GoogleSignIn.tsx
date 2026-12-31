import { useEffect, useRef, useState } from "react"
import { useNavigate } from "react-router"
import GoogleIcon from "../assets/google.svg"
import { Post } from "../api"
import { useAuthStore } from "../store/auth"
import { redirectToGoogleAuth } from "../hooks/oauth"
import { notifyWarning } from "../utils/notify"
import { User } from "../pages/admin/users"

/**
 * "Continue with Google", styled as our own button so it matches the
 * theme exactly (Google's iframe button can't be styled). Clicking opens
 * Google's account chooser in a popup via the Google Identity Services
 * token client - no page redirect - and the access token goes to
 * POST auth/google, which verifies it with Google.
 *
 * If Google's script can't load (ad blockers, restricted networks) the
 * same button falls back to the full-page redirect flow.
 */

export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string
const SCRIPT_SRC = "https://accounts.google.com/gsi/client"

interface TokenResponse {
    access_token?: string
    error?: string
}

export interface TokenClient {
    requestAccessToken: (overrides?: { prompt?: string }) => void
}

interface Gsi {
    accounts: {
        oauth2: {
            initTokenClient: (cfg: {
                client_id: string
                scope: string
                /** Preselects this account in Google's chooser. */
                login_hint?: string
                callback: (r: TokenResponse) => void
                error_callback?: (e: { type: string }) => void
            }) => TokenClient
        }
    }
}

declare global {
    interface Window {
        google?: Gsi
    }
}

let scriptPromise: Promise<Gsi> | null = null
export const loadGsi = () => {
    if (window.google?.accounts?.oauth2) return Promise.resolve(window.google)
    if (!scriptPromise) {
        scriptPromise = new Promise<Gsi>((resolve, reject) => {
            const s = document.createElement("script")
            s.src = SCRIPT_SRC
            s.async = true
            s.defer = true
            s.onload = () => (window.google?.accounts?.oauth2 ? resolve(window.google) : reject(new Error("Google script missing")))
            s.onerror = () => {
                scriptPromise = null
                reject(new Error("Google script failed to load"))
            }
            document.head.appendChild(s)
        })
    }
    return scriptPromise
}

interface LoginResponse {
    token: string
    expiresAt?: number
    user: User
}

const LABELS = {
    continue_with: "Continue with Google",
    signup_with: "Sign up with Google",
    signin_with: "Sign in with Google",
} as const

const GoogleSignIn = ({ text = "continue_with" }: { text?: keyof typeof LABELS }) => {
    const navigate = useNavigate()
    const setAuth = useAuthStore(s => s.setAuth)
    const client = useRef<TokenClient | null>(null)
    const [busy, setBusy] = useState(false)

    useEffect(() => {
        if (!GOOGLE_CLIENT_ID) return
        let cancelled = false
        loadGsi()
            .then(g => {
                if (cancelled) return
                client.current = g.accounts.oauth2.initTokenClient({
                    client_id: GOOGLE_CLIENT_ID,
                    scope: "openid email profile",
                    callback: async ({ access_token }) => {
                        if (!access_token) return setBusy(false)
                        try {
                            // Errors are shown as toasts by the API client.
                            const res = await Post<LoginResponse, { accessToken: string }>("auth/google", { accessToken: access_token })
                            if (res.status < 400) {
                                setAuth(res.data.token, res.data.user, res.data.expiresAt)
                                navigate("/app")
                            }
                        } catch {
                            // already shown as a toast by the API client
                        } finally {
                            setBusy(false)
                        }
                    },
                    // Popup closed or blocked: just re-enable the button.
                    error_callback: e => {
                        setBusy(false)
                        if (e.type === "popup_failed_to_open")
                            notifyWarning("Your browser blocked Google's window. Allow pop-ups for this site, then try again.")
                    },
                })
            })
            .catch(() => {
                client.current = null
            })
        return () => {
            cancelled = true
        }
    }, [navigate, setAuth])

    const start = async () => {
        // Google's script can still be loading: give it a moment before
        // leaving the page for the slower full-page sign-in.
        if (!client.current && GOOGLE_CLIENT_ID) {
            setBusy(true)
            await Promise.race([loadGsi().catch(() => null), new Promise(r => setTimeout(r, 6000))])
            setBusy(false)
        }
        if (client.current) {
            setBusy(true)
            client.current.requestAccessToken({ prompt: "select_account" })
        } else {
            redirectToGoogleAuth()
        }
    }

    return (
        <button
            type="button"
            onClick={start}
            disabled={busy}
            className="group flex h-12 w-full items-center justify-center gap-3 rounded-lg bg-field px-4 font-medium text-text transition hover:bg-text/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-60"
        >
            <img src={GoogleIcon} className="h-5 w-5" alt="" />
            {busy ? "Waiting for Google…" : LABELS[text]}
        </button>
    )
}

export default GoogleSignIn
