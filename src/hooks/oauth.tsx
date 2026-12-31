import { HOME } from "../pwa/domain"

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string

// Where Google sends the user back after they approve. Must be added to
// "Authorized redirect URIs" on this OAuth client in Google Cloud Console —
// separate from "Authorized JavaScript origins", which is a different field
// used only by the GIS SDK flow this replaces.
// Always the current address, whichever one the app was opened from.
const REDIRECT_URI = `${import.meta.env.PROD ? HOME : window.location.origin}/auth/oauth`

/**
 * Sends the browser to Google's own hosted consent screen using the
 * implicit grant (response_type=token) — the access token comes straight
 * back in the redirect URL fragment, so no client secret and no
 * server-side code exchange are needed.
 *
 * This intentionally does NOT use Google Identity Services (GIS) / One Tap.
 * It's a plain top-level navigation, so it is unaffected by FedCM being
 * disabled, third-party cookie restrictions, or any browser identity
 * permission state — it behaves the same in every browser.
 */
export const redirectToGoogleAuth = () => {
    const params = new URLSearchParams({
        client_id: GOOGLE_CLIENT_ID,
        redirect_uri: REDIRECT_URI,
        response_type: "token",
        scope: "openid email profile",
        prompt: "select_account",
    })

    window.location.href = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`
}

/**
 * Parses the URL fragment Google appends after redirecting back
 * (e.g. #access_token=...&token_type=Bearer&expires_in=3599).
 * Returns null if the fragment is missing or has no access_token.
 */
export const parseGoogleAuthCallback = (): { accessToken: string } | null => {
    const hash = window.location.hash.startsWith("#")
        ? window.location.hash.slice(1)
        : window.location.hash

    const params = new URLSearchParams(hash)
    const accessToken = params.get("access_token")

    if (!accessToken) {
        return null
    }

    return { accessToken }
}