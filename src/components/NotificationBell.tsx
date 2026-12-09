import { useEffect, useRef, useState } from "react"
import { useInfiniteQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query"
import { AnimatePresence, motion } from "framer-motion"
import { useNavigate } from "react-router"
import { toast } from "react-toastify"
import { createPortal } from "react-dom"
import { BellIcon, CheckCircleIcon, InfoIcon, WarningIcon, XCircleIcon, XIcon } from "@phosphor-icons/react"
import { Get, Post } from "../api/index"
import { onLive, useLiveStatus } from "../live/stream"
import { alreadyShown } from "../utils/notify"
import { SkeletonList } from "./Skeleton"
import { useIsNarrow } from "../hooks/narrow"
import { useBackToClose } from "../hooks/backClose"

/**
 * Header bell: unread badge, a paged list of notifications, and a toast
 * for each new one as it arrives on the live stream.
 *
 * The first page loads over HTTP when the header mounts (so the badge is
 * right immediately); new notifications are then added from the stream
 * without refetching. Older ones load a page at a time ("Load more").
 */

export interface AppNotification {
    id: number
    createdAt: string
    kind: "success" | "error" | "info" | "warning"
    title: string
    body: string
    link: string
    readAt: string | null
}

interface NotificationPage {
    items: AppNotification[]
    unread: number
    hasMore: boolean
    next: number
}

const PAGE = 15
const KEY = ["notifications"] as const

type Data = InfiniteData<NotificationPage, number>

const ago = (iso: string) => {
    const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
    if (s < 60) return "just now"
    if (s < 3600) return `${Math.floor(s / 60)}m ago`
    if (s < 86400) return `${Math.floor(s / 3600)}h ago`
    if (s < 7 * 86400) return `${Math.floor(s / 86400)}d ago`
    return new Date(iso).toLocaleDateString()
}

const KindIcon = ({ kind, size = 18 }: { kind: AppNotification["kind"]; size?: number }) => {
    switch (kind) {
        case "success": return <CheckCircleIcon size={size} weight="fill" className="text-primary shrink-0" />
        case "error": return <XCircleIcon size={size} weight="fill" className="text-danger shrink-0" />
        case "warning": return <WarningIcon size={size} weight="fill" className="text-orange-400 shrink-0" />
        default: return <InfoIcon size={size} weight="fill" className="text-text/50 shrink-0" />
    }
}

const NotificationBell = () => {
    const [open, setOpen] = useState(false)
    const box = useRef<HTMLDivElement>(null)
    const qc = useQueryClient()
    const navigate = useNavigate()
    const live = useLiveStatus()
    const narrow = useIsNarrow()
    const close = () => setOpen(false)
    useBackToClose(open, close)

    const q = useInfiniteQuery({
        queryKey: KEY,
        initialPageParam: 0,
        queryFn: async ({ pageParam }) => {
            const res = await Get<NotificationPage>(`notifications?limit=${PAGE}${pageParam ? `&before=${pageParam}` : ""}`, { silent: true })
            if (res.status >= 400) throw new Error(res.msg)
            return res.data
        },
        getNextPageParam: last => (last.hasMore ? last.next : undefined),
        staleTime: Infinity, // the stream keeps it current
    })

    const pages = q.data?.pages ?? []
    const items = pages.flatMap(p => p.items)
    const unread = pages[0]?.unread ?? 0

    const setUnread = (n: number) =>
        qc.setQueryData<Data>(KEY, d => d && { ...d, pages: d.pages.map((p, i) => (i === 0 ? { ...p, unread: Math.max(0, n) } : p)) })

    // Stream: new notifications go on top (+ toast); "read" elsewhere and
    // the hello frame keep the badge in step across tabs.
    useEffect(() => {
        const offCreated = onLive("notification", ev => {
            if (ev.action === "read") {
                if (typeof ev.data?.unread === "number") setUnread(ev.data.unread)
                if (ev.data?.unread === 0) {
                    qc.setQueryData<Data>(KEY, d => d && { ...d, pages: d.pages.map(p => ({ ...p, items: p.items.map(n => n.readAt ? n : { ...n, readAt: new Date().toISOString() }) })) })
                }
                return
            }
            if (ev.action !== "created" || !ev.data) return
            const n = ev.data as AppNotification
            // Upsert by id: a notification already listed (the HTTP page
            // load and a stream replay can overlap) is neither re-added
            // nor toasted again.
            const known = (qc.getQueryData<Data>(KEY)?.pages ?? []).some(p => p.items.some(x => x.id === n.id))
            if (known) return
            qc.setQueryData<Data>(KEY, d => {
                if (!d || d.pages.length === 0) return d
                const [first, ...rest] = d.pages
                return { ...d, pages: [{ ...first, items: [n, ...first.items], unread: first.unread + 1 }, ...rest] }
            })
            // Already toasted by the page that triggered it (same words).
            if (alreadyShown(n.body || n.title)) return
            const content = (
                <div className="flex flex-col gap-0.5">
                    <span className="font-medium">{n.title}</span>
                    {n.body && <span className="text-xs opacity-70">{n.body}</span>}
                </div>
            )
            const opts = { toastId: `n:${n.id}`, onClick: () => n.link && navigate(n.link) }
            if (n.kind === "success") toast.success(content, opts)
            else if (n.kind === "error") toast.error(content, opts)
            else if (n.kind === "warning") toast.warning(content, opts)
            else toast.info(content, opts)
        })
        const offHello = onLive("hello", ev => {
            if (typeof ev.data?.unread === "number" && ev.data.unread !== unread) {
                // Something arrived while disconnected: reload the first page.
                qc.invalidateQueries({ queryKey: KEY })
            }
        })
        return () => { offCreated(); offHello() }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [qc, navigate, unread])

    // Close on outside click / Escape.
    useEffect(() => {
        if (!open) return
        if (narrow) {
            // Full screen on phones: keep the page behind from scrolling.
            const prev = document.body.style.overflow
            document.body.style.overflow = "hidden"
            const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false) }
            document.addEventListener("keydown", onKey)
            return () => { document.body.style.overflow = prev; document.removeEventListener("keydown", onKey) }
        }
        const onDown = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false) }
        const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false) }
        document.addEventListener("mousedown", onDown)
        document.addEventListener("keydown", onKey)
        return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey) }
    }, [open, narrow])

    const markRead = async (ids: number[] | "all") => {
        const now = new Date().toISOString()
        qc.setQueryData<Data>(KEY, d => d && {
            ...d,
            pages: d.pages.map((p, i) => ({
                ...p,
                unread: i === 0 ? (ids === "all" ? 0 : Math.max(0, p.unread - ids.length)) : p.unread,
                items: p.items.map(n => (!n.readAt && (ids === "all" || ids.includes(n.id)) ? { ...n, readAt: now } : n)),
            })),
        })
        const res = await Post<{ unread: number }, { ids?: number[]; all?: boolean }>(
            "notifications/read", ids === "all" ? { all: true } : { ids }, { silent: true },
        )
        if (res.status < 400) setUnread(res.data.unread)
    }

    const openItem = (n: AppNotification) => {
        if (!n.readAt) markRead([n.id])
        setOpen(false)
        if (n.link) navigate(n.link)
    }

    const panel = (
        <>
            <div className={`flex items-center justify-between gap-2 px-4 shrink-0 ${narrow ? "h-16" : "h-12"}`}>
                <span className={narrow ? "text-lg font-semibold" : "text-sm font-semibold"}>Notifications</span>
                <span className="flex items-center gap-1">
                    {unread > 0 && (
                        <button onClick={() => markRead("all")} className={`text-primary hover:underline ${narrow ? "h-11 px-2 text-sm" : "text-xs"}`}>
                            Mark all as read
                        </button>
                    )}
                    {narrow && (
                        <button onClick={close} aria-label="Close notifications" className="-mr-2 h-11 w-11 flex items-center justify-center rounded-lg text-text/70 active:bg-text/[0.08]">
                            <XIcon size={20} />
                        </button>
                    )}
                </span>
            </div>
            <div className={narrow ? "flex-1 min-h-0 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]" : "max-h-[60vh] overflow-y-auto"}>
                {q.isLoading && <SkeletonList rows={4} className="px-4 py-4" />}
                {!q.isLoading && items.length === 0 && (
                    <div className="px-4 py-10 flex flex-col items-center gap-2 text-text/40">
                        <BellIcon size={28} />
                        <p className="text-sm">You're all caught up</p>
                    </div>
                )}
                {items.map(n => (
                    <button
                        key={n.id}
                        onClick={() => openItem(n)}
                        className={`w-full text-left flex gap-3 px-4 py-3 hover:bg-pale transition ${n.readAt ? "" : "bg-primary/[0.04]"}`}
                    >
                        <KindIcon kind={n.kind} />
                        <span className="flex-1 min-w-0">
                            <span className="flex items-center gap-2">
                                <span className={`text-sm truncate ${n.readAt ? "text-text/70" : "font-medium"}`}>{n.title}</span>
                                {!n.readAt && <span className="h-1.5 w-1.5 rounded-full bg-primary shrink-0" />}
                            </span>
                            {n.body && <span className="block text-xs text-text/50 mt-0.5 line-clamp-2">{n.body}</span>}
                            <span className="block text-[11px] text-text/35 mt-1">{ago(n.createdAt)}</span>
                        </span>
                    </button>
                ))}
                {q.hasNextPage && (
                    <button
                        onClick={() => q.fetchNextPage()}
                        disabled={q.isFetchingNextPage}
                        className="w-full h-11 text-xs text-text/60 hover:bg-pale disabled:opacity-50"
                    >
                        {q.isFetchingNextPage ? "Loading…" : "Load more"}
                    </button>
                )}
            </div>
        </>
    )

    return (
        <div className="relative" ref={box}>
            <button
                onClick={() => setOpen(o => !o)}
                aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
                title={live === "open" ? "Live updates on" : live === "off" ? "Notifications" : "Reconnecting live updates…"}
                className="relative h-11 w-11 sm:h-9 sm:w-9 flex items-center justify-center rounded-lg bg-pale text-text/70 transition hover:bg-text/10 hover:text-text"
            >
                <BellIcon size={18} weight={unread ? "fill" : "regular"} />
                {unread > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-danger text-paper text-[10px] font-semibold flex items-center justify-center tabular-nums">
                        {unread > 99 ? "99+" : unread}
                    </span>
                )}
                {live === "retrying" && <span className="absolute bottom-0.5 right-0.5 h-1.5 w-1.5 rounded-full bg-orange-400" />}
            </button>

            {narrow
                ? typeof document !== "undefined" && createPortal(
                    <AnimatePresence>
                        {open && (
                            <motion.div
                                key="notifications-sheet"
                                role="dialog"
                                aria-modal="true"
                                aria-label="Notifications"
                                initial={{ y: "100%" }}
                                animate={{ y: 0 }}
                                exit={{ y: "100%" }}
                                transition={{ type: "tween", duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                                className="fixed inset-0 z-[60] flex flex-col bg-paper pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]"
                            >
                                {panel}
                            </motion.div>
                        )}
                    </AnimatePresence>,
                    document.body,
                )
                : (
                    <AnimatePresence>
                        {open && (
                            <motion.div
                                initial={{ opacity: 0, y: -6 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -6 }}
                                transition={{ duration: 0.15 }}
                                className="absolute right-0 top-11 z-50 w-[380px] rounded-xl bg-paper shadow-xl ring-1 ring-text/10 overflow-hidden"
                            >
                                {panel}
                            </motion.div>
                        )}
                    </AnimatePresence>
                )}
        </div>
    )
}

export default NotificationBell
