import { swapKept } from "./kept"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useCallback } from "react"
import { DeleteReq, Get, Post, Put } from "."
import { useRouterStore } from "../store/router"

/* ---------- Types (mirror api/modules/router) ---------- */

export interface RouterListItem {
    id: number
    name: string
    brand: string
    model: string
    location: string
    latitude?: number | null
    longitude?: number | null
    /** False for a pin guessed from a place name, or none. */
    locationExact?: boolean
    /** "gps", "map", "place", or "" for pins from before this was kept. */
    locationSource?: string
    /** Metres, for "gps". */
    locationAccuracy?: number | null
    notes: string
    isActive: boolean
    remoteAccess: boolean
    createdAt: string
    connected: boolean
    /** connected AND the backend reached it in the last ~90s */
    online: boolean
    vpnStatus: string
    cpu: number
    memory: number
    activeUsers: number
    lastSeen: string
    provisioned: number
    lastStatAt: string | null
    /** False when platform policy stops the owner removing routers. */
    canRemove?: boolean
}

export interface RouterStatus {
    hasRouter: boolean
    routerCount: number
    anyConnected: boolean
    routerId?: number
    routerName?: string
    connected: boolean
    cmd?: string
    /** Live progress of the latest setup run (api: SetupProgress). */
    setup?: SetupProgress
}

export interface SetupProgress {
    /** Stages finished so far, 1..steps.length. */
    stage: number
    steps: string[]
    /** Seconds since the router downloaded the setup (frozen once done). */
    elapsedSeconds: number
    /** The backend has reached the router over the tunnel. */
    done: boolean
    lastStepSeconds: number
}

export interface DashboardStatPoint {
    time: string
    /** When it was read (unix ms). Missing = the router has no readings yet. */
    at?: number
    cpu: number
    memory: number
    download: number
    upload: number
    activeUsers: number
}

export interface RouterDashboard {
    hasRouter: boolean
    connected: boolean
    cmd?: string
    router: { id: number; name: string } | null
    stats: DashboardStatPoint[]
    uptimeSeconds: number
    lastSeen?: string
    online: boolean
    /** False = connected, but not replying to our checks (numbers are old). */
    answering?: boolean
}

export interface RouterUpdate {
    name?: string
    brand?: string
    model?: string
    location?: string
    notes?: string
    isActive?: boolean
    /** Set together; null with clearCoordinates false = unchanged. */
    latitude?: number | null
    longitude?: number | null
    /** How the point was found; null = it is the pin already saved. */
    locationSource?: string | null
    locationAccuracy?: number | null
    /** Remove the map pin. */
    clearCoordinates?: boolean
}

export interface ActiveSession {
    user: string
    address: string
    macAddress: string
    uptime: string
    uptimeSeconds: number
    download: number
    upload: number
    package?: string
}

export interface UsageBucket {
    time: string
    download: number
    upload: number
    peakUsers: number
    avgCpu: number
    avgMemory: number
    sampleCount: number
}

export interface UsageAnalytics {
    routerId: number
    routerName: string
    connected: boolean
    online: boolean
    hours: number
    totalDownload: number
    totalUpload: number
    peakUsers: number
    avgCpu: number
    firstLogins: number
    series: UsageBucket[]
    packages: { package: string; logins: number }[]
    sessions: ActiveSession[]
    sessionsError?: string
}

export interface WinBoxRelay {
    host: string
    port: number
    address: string
    allowedIp: string
    expiresAt: string
    idleMins: number
}

export interface RemoteAccessState {
    enabled: boolean
    ports: string[]
    note: string
    connected: boolean
    wanAddress: string
    vpnAddress: string
    uptimeSeconds: number
    lastSeen?: string
    checkedAt: string
}

/* ---------- Calls ---------- */

export const routerApi = {
    list: () => Get<{ routers: RouterListItem[] }>("router/list"),
    check: () => Get<RouterStatus>("router/check"),
    /** The chosen router's, or the given one's (only where none is chosen). */
    dashboard: (id?: number | null) => Get<RouterDashboard>(`router/dashboard${id ? `?routerId=${id}` : ""}`),
    analytics: (hours: number) => Get<UsageAnalytics>(`router/analytics?hours=${hours}`),
    create: (name: string) => Post<{ cmd: string; id: number; name: string }, { name: string }>("router", { name }),
    update: (id: number, body: RouterUpdate) => Put<RouterListItem, RouterUpdate>(`router/${id}`, body),
    remove: (id: number) => DeleteReq<null>(`router/${id}`),
    /** Pushes every voucher to the router: slow on big lists, so a long timeout. */
    syncVouchers: (id: number) => Post<{ provisioned: number; pending: number }, object>(`router/${id}/hotspot/sync`, {}, { timeoutMs: 120_000 }),
    /** Install the current login/status pages, walled garden and trial setting now. */
    pushPortal: (id: number) => Post<{ routerId: number }, object>(`router/${id}/portal/push`, {}),
    remoteAccess: (id: number) => Get<RemoteAccessState>(`router/${id}/remote-access`),
    /** One-time link to the router's WebFig through the server. */
    openWebFig: (id: number) => Post<{ url: string; expiresIn: number; keep?: string }, Record<string, never>>(`router/${id}/remote/webfig`, {}),
    /** Keeps a WebFig session open while its tab is open. */
    webFigKeepalive: (id: number, keep: string) => Post<null, { keep: string }>(`router/${id}/remote/webfig/keepalive`, { keep }, { silent: true }),
    /** Temporary WinBox relay on the server for this router. */
    openWinBox: (id: number) => Post<WinBoxRelay, Record<string, never>>(`router/${id}/remote/winbox`, {}),
    closeWinBox: (id: number) => DeleteReq<null>(`router/${id}/remote/winbox`),
    setRemoteAccess: (id: number, enabled: boolean) =>
        Post<RemoteAccessState, { enabled: boolean }>(`router/${id}/remote-access`, { enabled }),
}

/** Throws the server's message for a non-2xx envelope so react-query sees an error. */
export const unwrap = async <T,>(p: Promise<{ status: number; data: T; msg: string }>): Promise<T> => {
    const res = await p
    if (res.status >= 400) throw new Error(res.msg || `Request failed (${res.status})`)
    return res.data
}

export const routerKeys = {
    list: ["routers", "list"] as const,
}

/** The caller's routers. Refreshed on demand (focus, mutations), never polled. */
export const useRouters = () =>
    useQuery({
        queryKey: routerKeys.list,
        queryFn: () => unwrap(routerApi.list()),
        staleTime: 30_000,
    })

/**
 * Switches the active router and drops every cached query except the
 * router list, so no page can briefly show the previous router's data.
 * Pages re-mount (Layout keys <main> on the router id) and refetch, over
 * that router's own last answers if it was open before (api/kept.ts).
 */
export const useSwitchRouter = () => {
    const queryClient = useQueryClient()
    const setActiveRouterId = useRouterStore(s => s.setActiveRouterId)
    return useCallback((id: number) => {
        const before = useRouterStore.getState().activeRouterId
        if (before === id) return
        // First sign-in: nothing was chosen, so the dashboard and router
        // pages were answered for the oldest router, the one being chosen
        // now: keep those. Lists covered every router, so with more than one
        // they are loaded again.
        if (before === null) {
            setActiveRouterId(id)
            const list = queryClient.getQueryData<{ routers: RouterListItem[] }>(routerKeys.list)
            if ((list?.routers.length ?? 0) > 1) queryClient.removeQueries({ queryKey: ["page"] })
            return
        }
        swapKept(() => {
            setActiveRouterId(id)
            queryClient.removeQueries({ predicate: q => q.queryKey[0] !== "routers" })
        })
    }, [queryClient, setActiveRouterId])
}
