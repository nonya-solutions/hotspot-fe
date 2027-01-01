import { useEffect, useState } from "react"
import { useLocation } from "react-router"
import { useAuthStore } from "../store/auth"
import { syncPush, usePermissions } from "../pwa/permissions"
import { shouldOffer, useInstallAvailable } from "../pwa/install"
import PermissionPrompt from "./PermissionPrompt"
import { useNeedsPhone } from "../hooks/needsPhone"

const ASKED_KEY = "nonyfi.notifications.askedAt"
const SNOOZE_MS = 14 * 24 * 60 * 60 * 1000

/**
 * Phone notifications:
 *   - while signed in with notifications allowed, makes sure the server
 *     can reach this device (renews the subscription on every start and
 *     after switching account);
 *   - offers to turn them on once after sign-in (our own sheet first,
 *     then the browser's), at most every two weeks if declined, and never
 *     on top of the install offer.
 */
const PushSync = () => {
    const userId = useAuthStore(s => s.user?.email ?? null)
    // Not while visiting: this device is the super admin's, not theirs.
    const signedIn = useAuthStore(s => Boolean(s.token) && !s.home)
    const { pathname } = useLocation()
    const perms = usePermissions()
    const installAvailable = useInstallAvailable()
    const [ask, setAsk] = useState(false)
    const needsPhone = useNeedsPhone()
    const inApp = /^\/(admin|agent|super)/.test(pathname)

    useEffect(() => {
        if (signedIn && perms.notifications === "granted") syncPush()
    }, [signedIn, userId, perms.notifications])

    useEffect(() => {
        if (!signedIn || !inApp || needsPhone || ask || perms.notifications !== "prompt" || shouldOffer()) return
        const at = Number(localStorage.getItem(ASKED_KEY) || 0)
        if (Date.now() - at < SNOOZE_MS) return
        setAsk(true)
    }, [signedIn, inApp, needsPhone, perms.notifications, installAvailable, ask])

    const close = () => {
        localStorage.setItem(ASKED_KEY, String(Date.now()))
        setAsk(false)
    }

    return <PermissionPrompt kind="notifications" open={ask} onClose={close} />
}

export default PushSync
