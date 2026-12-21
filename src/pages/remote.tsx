import { useEffect, useRef, useState } from "react"
import { Link, Navigate } from "react-router"
import { ArrowLeftIcon, ArrowsOutSimpleIcon, ArrowsClockwiseIcon, BrowserIcon, DesktopIcon } from "@phosphor-icons/react"
import { routerApi, unwrap, useRouters } from "../api/routers"
import { useAuthStore } from "../store/auth"
import { useRouterStore } from "../store/router"
import { AGENT_ROLE, MANAGER_ROLE } from "../api/agent"
import { SUPER_ADMIN } from "../components/SuperLayout"
import RemoteManage from "../components/RemoteManage"
import Logo from "../components/Logo"
import Skeleton from "../components/Skeleton"

/** Where Index sends the user after signing in. */
export const NEXT_KEY = "nf_next"

/**
 * hotspot.bvrdesign.africa/remote - the router's own WebFig, full screen,
 * for the owner and Hotspot Admins.
 *
 * The WebFig itself is framed from a separate port of the API (REMOTE_PORT):
 * the router's pages run the router's JavaScript, which must never share an
 * origin with this dashboard or the API. The frame is cross-origin, so it
 * cannot read this page, its storage or its session.
 */
const Remote = () => {
    const { token, user } = useAuthStore()
    const { data: routerList, isLoading } = useRouters()
    const routers = routerList?.routers
    const active = useRouterStore(s => s.activeRouterId)
    const [routerId, setRouterId] = useState<number | null>(null)
    const [src, setSrc] = useState<string | null>(null)
    const [opening, setOpening] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [mode, setMode] = useState<"webfig" | "winbox">("webfig")
    const frame = useRef<HTMLIFrameElement>(null)
    // Keepalive token: the session stays open while this tab is open.
    const keep = useRef<string | null>(null)

    const id = routerId ?? (routers?.find(r => r.id === active)?.id ?? routers?.[0]?.id ?? null)
    const current = routers?.find(r => r.id === id)

    const open = async (rid: number) => {
        setOpening(true)
        setError(null)
        setSrc(null)
        try {
            const { url, keep: k } = await unwrap(routerApi.openWebFig(rid))
            keep.current = k ?? null
            setSrc(url)
        } catch (e) {
            setError(e instanceof Error ? e.message : "Couldn't open the router")
        } finally {
            setOpening(false)
        }
    }

    // Open WebFig for the selected router once it is known and online.
    useEffect(() => {
        if (mode === "webfig" && current?.online) void open(current.id)
        else setSrc(null)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [current?.id, current?.online, mode])

    // Ping every minute while the frame is up; the server ends the session
    // a few minutes after the pings stop (this tab closed). If it has
    // already ended, open a fresh one.
    useEffect(() => {
        if (!src || !current?.id) return
        const rid = current.id
        const t = window.setInterval(async () => {
            if (!keep.current) return
            try {
                const res = await routerApi.webFigKeepalive(rid, keep.current)
                if (res.status === 410) void open(rid)
            } catch { /* a missed ping is fine; the next one retries */ }
        }, 60_000)
        return () => window.clearInterval(t)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [src, current?.id])

    if (!token) {
        sessionStorage.setItem(NEXT_KEY, "/remote")
        return <Navigate to="/auth/login" replace />
    }
    if (user?.mustChangePassword) return <Navigate to="/auth/password" replace />
    if (user?.role === AGENT_ROLE) return <Navigate to="/agent" replace />
    if (user?.role === SUPER_ADMIN) return <Navigate to="/super" replace />
    if (user?.role === MANAGER_ROLE) return <Navigate to="/admin/collections" replace />

    return (
        <div className="h-dvh w-full flex flex-col bg-paper text-text">
            <header className="h-14 shrink-0 flex items-center gap-3 px-3 md:px-5 bg-pale/60">
                <Link to="/admin" className="h-9 w-9 rounded-lg flex items-center justify-center hover:bg-text/[0.06]" aria-label="Back to dashboard">
                    <ArrowLeftIcon size={18} />
                </Link>
                <span className="hidden sm:block"><Logo size={20} /></span>

                <select
                    value={id ?? ""}
                    onChange={e => setRouterId(Number(e.target.value))}
                    className="h-9 px-3 rounded-lg bg-field outline-none text-sm min-w-0 max-w-[45vw]"
                    aria-label="Router"
                >
                    {routers?.map(r => (
                        <option key={r.id} value={r.id}>{r.name}{r.online ? "" : " (offline)"}</option>
                    ))}
                </select>

                <div className="flex rounded-lg bg-text/[0.06] p-0.5 text-sm">
                    <button type="button" onClick={() => setMode("webfig")} className={`h-8 px-3 rounded-md flex items-center gap-1.5 ${mode === "webfig" ? "bg-paper font-medium" : "text-text/60"}`}>
                        <BrowserIcon size={15} /> <span className="hidden sm:inline">WebFig</span>
                    </button>
                    <button type="button" onClick={() => setMode("winbox")} className={`h-8 px-3 rounded-md flex items-center gap-1.5 ${mode === "winbox" ? "bg-paper font-medium" : "text-text/60"}`}>
                        <DesktopIcon size={15} /> <span className="hidden sm:inline">WinBox</span>
                    </button>
                </div>

                <div className="ml-auto flex items-center gap-1">
                    {mode === "webfig" && current?.online && (
                        <>
                            <button type="button" onClick={() => open(current.id)} disabled={opening} className="h-9 w-9 rounded-lg flex items-center justify-center hover:bg-text/[0.06] disabled:opacity-50" aria-label="Reconnect">
                                <ArrowsClockwiseIcon size={18} />
                            </button>
                            <button type="button" onClick={() => frame.current?.requestFullscreen?.()} disabled={!src} className="h-9 w-9 rounded-lg flex items-center justify-center hover:bg-text/[0.06] disabled:opacity-50" aria-label="Full screen">
                                <ArrowsOutSimpleIcon size={18} />
                            </button>
                        </>
                    )}
                </div>
            </header>

            <main className="flex-1 min-h-0">
                {isLoading ? (
                    <div className="h-full p-4 md:p-6"><Skeleton className="h-full w-full rounded-xl" /></div>
                ) : !routers?.length ? (
                    <Notice title="No routers yet" body="Add and connect a router from the dashboard first." />
                ) : mode === "winbox" && id ? (
                    <div className="max-w-3xl mx-auto p-4 md:p-8">
                        <RemoteManage routerId={id} online={Boolean(current?.online)} />
                    </div>
                ) : !current?.online ? (
                    <Notice title="Router offline" body="It must be connected to NonyFi to manage it remotely. It shows up here again as soon as it reconnects." />
                ) : error ? (
                    <Notice title="Couldn't open the router" body={error} action={() => open(current.id)} />
                ) : !src ? (
                    <Notice title="Connecting to the router…" body="Opening a private, secure connection." />
                ) : (
                    <iframe
                        ref={frame}
                        key={src}
                        src={src}
                        title={`${current.name} - WebFig`}
                        className="w-full h-full border-0 bg-white"
                        referrerPolicy="no-referrer"
                        allow="fullscreen; clipboard-write"
                    />
                )}
            </main>
        </div>
    )
}

const Notice = ({ title, body, action }: { title: string; body?: string; action?: () => void }) => (
    <div className="h-full flex items-center justify-center p-6">
        <div className="max-w-sm text-center flex flex-col gap-2 items-center">
            <h1 className="text-lg font-semibold">{title}</h1>
            {body && <p className="text-sm text-text/55">{body}</p>}
            {action && (
                <button type="button" onClick={action} className="mt-2 h-10 px-4 rounded-lg bg-primary text-paper font-medium">Try again</button>
            )}
        </div>
    </div>
)

export default Remote
