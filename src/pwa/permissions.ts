import { useEffect, useSyncExternalStore } from "react"
import { Get, Post } from "../api/index"
import { isIOS, isStandalone } from "./install"

/**
 * What this device lets NonyFi do: notifications (sales and payouts on
 * the phone's lock screen), the camera (scanning voucher codes) and
 * location (placing routers on the map).
 *
 * The browser's own permission dialog can only be shown once; if it is
 * refused, only the browser settings can undo it. So we always explain
 * first in our own sheet (PermissionPrompt) and only then ask the browser.
 */

export type PermissionKind = "notifications" | "camera" | "location"
/** "unsupported": this browser can't do it (or, on iPhone, not until the
 *  app is on the home screen). */
export type PermissionState = "granted" | "denied" | "prompt" | "unsupported"

const state: Record<PermissionKind, PermissionState> = {
    notifications: "prompt",
    camera: "prompt",
    location: "prompt",
}
const subs = new Set<() => void>()
let snapshot = { ...state }
const set = (kind: PermissionKind, s: PermissionState) => {
    if (state[kind] === s) return
    state[kind] = s
    snapshot = { ...state }
    subs.forEach(f => f())
}

export const pushSupported = () =>
    typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window

/** iPhone/iPad only allow notifications for apps on the home screen. */
export const pushNeedsInstall = () => isIOS() && !isStandalone()

const queryName: Partial<Record<PermissionKind, PermissionName>> = {
    camera: "camera" as PermissionName,
    location: "geolocation",
}

/** Reads the current state of every permission (and follows changes). */
export const refreshPermissions = async () => {
    if (!pushSupported()) set("notifications", "unsupported")
    else if (pushNeedsInstall() && Notification.permission !== "granted") set("notifications", "unsupported")
    else set("notifications", Notification.permission === "default" ? "prompt" : Notification.permission)

    if (!navigator.mediaDevices?.getUserMedia) set("camera", "unsupported")
    if (!("geolocation" in navigator)) set("location", "unsupported")

    for (const kind of ["camera", "location"] as const) {
        if (state[kind] === "unsupported") continue
        try {
            const status = await navigator.permissions.query({ name: queryName[kind]! })
            set(kind, status.state)
            status.onchange = () => set(kind, status.state)
        } catch {
            /* Safari before 16 can't tell: keep "prompt" (asking is harmless) */
        }
    }
}

const urlBase64ToUint8Array = (base64: string) => {
    const padding = "=".repeat((4 - (base64.length % 4)) % 4)
    const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"))
    return Uint8Array.from(raw, c => c.charCodeAt(0))
}

/**
 * Makes sure the server can reach this device: subscribes (or renews the
 * subscription) and sends it to the API for the signed-in person. Safe to
 * call on every start; does nothing unless notifications are allowed.
 */
export const syncPush = async (): Promise<boolean> => {
    if (!pushSupported() || Notification.permission !== "granted") return false
    try {
        const reg = await navigator.serviceWorker.ready
        const key = await Get<{ publicKey: string }>("push/key", { silent: true })
        if (key.status >= 400 || !key.data?.publicKey) return false
        const serverKey = urlBase64ToUint8Array(key.data.publicKey)

        let sub = await reg.pushManager.getSubscription()
        // A subscription made with another server key can't be used.
        const current = sub?.options.applicationServerKey
        if (sub && current && new Uint8Array(current).toString() !== serverKey.toString()) {
            await sub.unsubscribe()
            sub = null
        }
        sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: serverKey })
        const res = await Post("push/subscribe", sub.toJSON(), { silent: true })
        return res.status < 400
    } catch {
        return false
    }
}

/** Stops notifications to this device for the signed-in person. */
export const stopPush = async () => {
    if (!pushSupported()) return
    try {
        const reg = await navigator.serviceWorker.getRegistration()
        const sub = await reg?.pushManager.getSubscription()
        if (!sub) return
        await Post("push/unsubscribe", { endpoint: sub.endpoint }, { silent: true })
    } catch {
        /* offline: the server forgets the device when a push bounces */
    }
}

/** Shows the browser's own dialog. Resolves to the new state. */
export const requestPermission = async (kind: PermissionKind): Promise<PermissionState> => {
    try {
        if (kind === "notifications") {
            if (!pushSupported() || pushNeedsInstall()) return "unsupported"
            const r = await Notification.requestPermission()
            set(kind, r === "default" ? "prompt" : r)
            if (r === "granted") await syncPush()
        } else if (kind === "camera") {
            const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } })
            stream.getTracks().forEach(t => t.stop())
            set(kind, "granted")
        } else {
            await new Promise<void>((resolve, reject) =>
                navigator.geolocation.getCurrentPosition(() => resolve(), reject, { timeout: 15_000 }))
            set(kind, "granted")
        }
    } catch (e) {
        const denied = (e as { name?: string; code?: number })?.name === "NotAllowedError" || (e as { code?: number })?.code === 1
        if (denied) set(kind, "denied")
    }
    return state[kind]
}

/** Live permission states; reads them once on first use. */
let started = false
export const usePermissions = () => {
    useEffect(() => {
        if (started) return
        started = true
        refreshPermissions()
        document.addEventListener("visibilitychange", () => {
            if (document.visibilityState === "visible") refreshPermissions()
        })
    }, [])
    return useSyncExternalStore(
        cb => { subs.add(cb); return () => subs.delete(cb) },
        () => snapshot,
        () => snapshot,
    )
}
