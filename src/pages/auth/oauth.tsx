import { useEffect, useRef, useState } from "react"
import { useNavigate } from "react-router"
import { Post } from "../../api"
import Loader from "../../components/Loader"
import { parseGoogleAuthCallback } from "../../hooks/oauth"
import { useAuthStore } from "../../store/auth"
import { User } from "../admin/users"

// import { useAuthStore } from "@/store/auth"

interface GoogleAuthRequest {
    accessToken: string
}

interface GoogleAuthResponse {
    token: string
    user: User
}

/**
 * Route: /auth/oauth
 * Google redirects here after the user approves access, with the token
 * in the URL fragment (never sent to any server by the browser itself).
 * This reads it, hands it to our backend to verify + exchange for a
 * session, then continues into the app.
 */
const GoogleCallback = () => {
    const navigate = useNavigate()
    const [error, setError] = useState("")
    const [exchanging, setExchanging] = useState(true)
    const hasRun = useRef(false)
    const { setAuth } = useAuthStore()

    useEffect(() => {
        // Effects can run twice in dev (StrictMode); the token exchange
        // should only ever fire once per redirect.
        if (hasRun.current) return
        hasRun.current = true

        const parsed = parseGoogleAuthCallback()

        if (!parsed) {
            setError("Google sign-in failed or was cancelled.")
            setExchanging(false)
            return
        }

        Post<GoogleAuthResponse, GoogleAuthRequest>("auth/google", {
            accessToken: parsed.accessToken,
        })
            .then((res) => {
                if (res.status >= 400) {
                    setError(res.msg || "Google sign-in failed")
                    return
                }

                // useAuthStore.getState().setToken(res.data.token)
                setAuth(res.data.token, res.data?.user, (res.data as { expiresAt?: number })?.expiresAt)
                navigate("/app")
            })
            .catch(() => {
                setError("Something went wrong. Please try again.")
            })
            .finally(() => {
                setExchanging(false)
            })
    }, [navigate])

    return (
        <div className="flex items-center justify-center h-screen">
            <div className="flex flex-col items-center gap-3">
                {error ? (
                    <>
                        <p className="text-danger">{error}</p>
                        <button
                            onClick={() => navigate("/auth/login", { replace: true })}
                            className="underline"
                        >
                            Back to login
                        </button>
                    </>
                ) : (
                    <Loader loading={exchanging}>
                        <p className="text-text/50">Signing you in...</p>
                    </Loader>
                )}
            </div>
        </div>
    )
}

export default GoogleCallback