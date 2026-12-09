import { useState, type ReactNode } from "react"
import {
    BellRingingIcon, CameraIcon, CheckCircleIcon, DeviceMobileIcon, DownloadSimpleIcon, ExportIcon, MapPinIcon, PlusSquareIcon, ProhibitIcon,
} from "@phosphor-icons/react"
import Modal from "./Modal"
import {
    pushNeedsInstall, requestPermission, usePermissions, type PermissionKind, type PermissionState,
} from "../pwa/permissions"
import { isIOS, isStandalone, promptInstall, useInstallAvailable } from "../pwa/install"

export const PERMISSION_COPY: Record<PermissionKind, { title: string; why: string; icon: ReactNode; perks: string[] }> = {
    notifications: {
        title: "Notifications",
        why: "Get sales, payouts and router alerts on this device, even when NonyFi is closed.",
        icon: <BellRingingIcon size={22} weight="fill" />,
        perks: ["Know the moment a voucher is sold", "Hear when a router goes offline", "Turn it off any time in Settings"],
    },
    camera: {
        title: "Camera",
        why: "Scan voucher codes instead of typing them.",
        icon: <CameraIcon size={22} weight="fill" />,
        perks: ["Point at a printed voucher to fill in the code", "Pictures stay on this device"],
    },
    location: {
        title: "Location",
        why: "Place your routers on the map from where you are standing.",
        icon: <MapPinIcon size={22} weight="fill" />,
        perks: ["Used only when you tap \"Use my location\"", "Never tracked in the background"],
    },
}

/** How to undo a "Block" in the browser, in plain words. */
export const BLOCKED_HELP = isIOS()
    ? "Open the iPhone Settings app, find NonyFi (or Safari), and allow it there."
    : "Tap the icon next to the web address (or open the app's settings), choose Permissions, and allow it."

const IOSInstallSteps = () => (
    <ol className="rounded-xl bg-text/[0.04] p-4 flex flex-col gap-3 text-sm">
        <li className="flex items-center gap-3">
            <span className="h-6 w-6 rounded-full bg-primary text-paper text-xs font-semibold flex items-center justify-center shrink-0">1</span>
            <span>Tap <ExportIcon size={16} className="inline text-primary" aria-label="Share" /> Share in Safari</span>
        </li>
        <li className="flex items-center gap-3">
            <span className="h-6 w-6 rounded-full bg-primary text-paper text-xs font-semibold flex items-center justify-center shrink-0">2</span>
            <span>Choose <PlusSquareIcon size={16} className="inline text-primary" /> Add to Home Screen</span>
        </li>
        <li className="flex items-center gap-3">
            <span className="h-6 w-6 rounded-full bg-primary text-paper text-xs font-semibold flex items-center justify-center shrink-0">3</span>
            <span>Open NonyFi from your home screen and turn notifications on</span>
        </li>
    </ol>
)

/**
 * Our own explanation before the browser's permission dialog (which can
 * only be shown once). Styled like the rest of the app.
 */
const PermissionPrompt = ({ kind, open, onClose, onResult }: {
    kind: PermissionKind
    open: boolean
    onClose: () => void
    onResult?: (s: PermissionState) => void
}) => {
    const perms = usePermissions()
    const [busy, setBusy] = useState(false)
    const copy = PERMISSION_COPY[kind]
    const current = perms[kind]
    const needsInstall = kind === "notifications" && pushNeedsInstall()

    const allow = async () => {
        setBusy(true)
        try {
            const s = await requestPermission(kind)
            onResult?.(s)
            if (s === "granted") onClose()
        } finally {
            setBusy(false)
        }
    }

    return (
        <Modal open={open} onClose={onClose} position="bottom">
            <div className="flex flex-col gap-5 pb-1">
                <div className="flex items-center gap-4">
                    <div className="h-14 w-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">{copy.icon}</div>
                    <div className="min-w-0">
                        <h3 className="text-lg font-semibold">Allow {copy.title.toLowerCase()}</h3>
                        <p className="text-sm text-text/55">{copy.why}</p>
                    </div>
                </div>

                {current === "denied" ? (
                    <div className="rounded-xl bg-danger/10 text-danger p-4 text-sm flex gap-3">
                        <ProhibitIcon size={18} className="shrink-0 mt-0.5" />
                        <p>{copy.title} is blocked for NonyFi. {BLOCKED_HELP}</p>
                    </div>
                ) : needsInstall ? (
                    <>
                        <p className="text-sm text-text/70">On iPhone and iPad, notifications work once NonyFi is on your home screen.</p>
                        <IOSInstallSteps />
                    </>
                ) : (
                    <ul className="flex flex-col gap-2.5">
                        {copy.perks.map(p => (
                            <li key={p} className="flex items-center gap-3 text-sm">
                                <CheckCircleIcon size={18} weight="fill" className="text-primary shrink-0" /> {p}
                            </li>
                        ))}
                    </ul>
                )}

                <div className="flex gap-3">
                    <button type="button" onClick={onClose} className="h-12 flex-1 rounded-lg bg-text/[0.06] text-text/70">
                        {current === "denied" || needsInstall ? "Close" : "Not now"}
                    </button>
                    {current !== "denied" && !needsInstall && (
                        <button type="button" onClick={allow} disabled={busy} className="h-12 flex-[1.4] rounded-lg bg-primary text-paper font-medium disabled:opacity-70">
                            {busy ? "Waiting for your answer…" : "Allow"}
                        </button>
                    )}
                </div>
            </div>
        </Modal>
    )
}

const STATUS: Record<PermissionState, { label: string; cls: string }> = {
    granted: { label: "Allowed", cls: "bg-primary/10 text-primary" },
    denied: { label: "Blocked", cls: "bg-danger/10 text-danger" },
    prompt: { label: "Not asked", cls: "bg-text/[0.06] text-text/60" },
    unsupported: { label: "Not available", cls: "bg-text/[0.06] text-text/45" },
}

/**
 * Settings: every permission NonyFi can use on this device, whether it is
 * allowed, and a button to allow it (through PermissionPrompt).
 */
export const AppPermissions = ({ kinds = ["notifications", "camera", "location"] }: { kinds?: PermissionKind[] }) => {
    const perms = usePermissions()
    const [asking, setAsking] = useState<PermissionKind | null>(null)
    const installAvailable = useInstallAvailable()
    const installed = isStandalone()

    const row = (icon: ReactNode, title: string, why: string, status: { label: string; cls: string }, action?: ReactNode) => (
        <div key={title} className="flex items-center gap-3 py-3">
            <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">{icon}</div>
            <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium">{title}</p>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${status.cls}`}>{status.label}</span>
                </div>
                <p className="text-xs text-text/45">{why}</p>
            </div>
            {action}
        </div>
    )

    const actionFor = (kind: PermissionKind) => {
        const s = perms[kind]
        if (s === "granted") return null
        if (kind === "notifications" && pushNeedsInstall()) {
            return <button type="button" onClick={() => setAsking(kind)} className="h-9 shrink-0 rounded-lg bg-text/[0.06] px-3 text-xs font-medium">How?</button>
        }
        if (s === "unsupported") return null
        return (
            <button type="button" onClick={() => setAsking(kind)} className={`h-9 shrink-0 rounded-lg px-3.5 text-xs font-semibold ${s === "denied" ? "bg-text/[0.06]" : "bg-primary text-white"}`}>
                {s === "denied" ? "How to allow" : "Allow"}
            </button>
        )
    }

    return (
        <div className="rounded-xl p-5 flex flex-col bg-pale">
            <div className="mb-1">
                <h3 className="font-semibold">App permissions</h3>
                <p className="text-sm text-text/40">What NonyFi may use on this device. Only you can change these.</p>
            </div>
            <div className="divide-y divide-text/5">
                {row(
                    <DeviceMobileIcon size={20} weight="fill" />,
                    "Installed app",
                    "Opens full screen from your home screen, and is needed for notifications on iPhone.",
                    installed ? STATUS.granted : { label: "In the browser", cls: STATUS.prompt.cls },
                    !installed && installAvailable ? (
                        <button type="button" onClick={() => promptInstall()} className="h-9 shrink-0 rounded-lg bg-primary px-3.5 text-xs font-semibold text-white flex items-center gap-1.5">
                            <DownloadSimpleIcon size={14} /> Install
                        </button>
                    ) : undefined,
                )}
                {kinds.map(kind => {
                    const c = PERMISSION_COPY[kind]
                    const s = perms[kind]
                    const status = kind === "notifications" && pushNeedsInstall() && s !== "granted"
                        ? { label: "Install the app first", cls: STATUS.prompt.cls }
                        : STATUS[s]
                    return row(c.icon, c.title, c.why, status, actionFor(kind))
                })}
            </div>
            {asking && <PermissionPrompt kind={asking} open onClose={() => setAsking(null)} />}
        </div>
    )
}

export default PermissionPrompt
