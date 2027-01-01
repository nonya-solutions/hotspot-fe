import { CaretDownIcon, CheckIcon, PlusIcon, WifiHighIcon } from "@phosphor-icons/react"
import { useEffect, useMemo, useRef, useState } from "react"
import Modal from "./Modal"
import PageBoundary from "./PageBoundary"
import { lazyPage } from "../utils/lazyPage"
import SearchField from "./SearchField"
import { SkeletonList } from "./Skeleton"
import { useRouters, useSwitchRouter } from "../api/routers"
import { useRouterStore } from "../store/router"
import { matches } from "../utils/search"

const AddRouterFlow = lazyPage(() => import("./AddRouterFlow"))

const StatusDot = ({ online, connected }: { online: boolean; connected: boolean }) => (
    <span
        className={`h-2 w-2 shrink-0 rounded-full ${online ? "bg-primary" : connected ? "bg-orange-400" : "bg-danger"}`}
        aria-label={online ? "Online" : connected ? "Offline" : "Not connected"}
    />
)

/**
 * Header dropdown: shows the active router, lets the operator switch to
 * another of their routers, or add a new one. Switching re-scopes every
 * page's data to that router (see useSwitchRouter).
 */
const RouterSwitcher = () => {
    const { data, isLoading, isFetching } = useRouters()
    const activeRouterId = useRouterStore(s => s.activeRouterId)
    const switchRouter = useSwitchRouter()
    const [open, setOpen] = useState(false)
    const [adding, setAdding] = useState(false)
    const [search, setSearch] = useState("")
    const ref = useRef<HTMLDivElement>(null)

    const routers = useMemo(() => data?.routers ?? [], [data])
    const active = routers.find(r => r.id === activeRouterId)

    // Keep the selection valid: default to the first router, and recover
    // if the stored router was deleted or belongs to another account.
    useEffect(() => {
        // Wait for a fresh list so a just-created router isn't "corrected" away.
        if (!routers.length || isFetching) return
        if (!active) switchRouter(routers[routers.length - 1].id) // list is newest-first; oldest = primary
    }, [routers, active, isFetching, switchRouter])

    useEffect(() => {
        const close = (e: MouseEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
        }
        document.addEventListener("mousedown", close)
        return () => document.removeEventListener("mousedown", close)
    }, [])

    return (
        <div className="relative min-w-0" ref={ref}>
            <button
                type="button"
                onClick={() => { setSearch(""); setOpen(o => !o) }}
                aria-haspopup="listbox"
                aria-expanded={open}
                className="font-semibold text-xs sm:text-sm items-center gap-2 flex text-primary bg-primary/10 h-11 sm:h-9 px-3.5 rounded-lg min-w-0 max-w-full sm:max-w-xs transition hover:bg-primary/15"
            >
                <WifiHighIcon size={16} className="shrink-0" />
                <span className="truncate">
                    {isLoading ? <span className="inline-block h-3.5 w-24 align-middle rounded-md bg-primary/15 animate-pulse" /> : active?.name ?? (routers.length ? "Select router" : "No router")}
                </span>
                {active && <StatusDot online={active.online} connected={active.connected} />}
                <CaretDownIcon size={12} weight="fill" className={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
            </button>

            {open && (
                <div
                    role="listbox"
                    className="absolute left-0 top-[calc(100%+6px)] z-30 w-72 max-w-[calc(100vw-32px)] rounded-xl bg-overlay shadow-lg py-1.5"
                >
                    <p className="px-3 pt-2 pb-1 text-[11px] uppercase tracking-wide text-text/40">Your routers</p>
                    {routers.length > 5 && (
                        <div className="px-3 py-1.5">
                            <SearchField value={search} onChange={setSearch} placeholder="Search routers" className="w-full" />
                        </div>
                    )}
                    <div className="max-h-72 overflow-auto">
                        {isLoading && <SkeletonList rows={2} className="px-3 py-2" />}
                        {routers.filter(r => matches(search, r.name)).map(r => (
                            <button
                                key={r.id}
                                type="button"
                                role="option"
                                aria-selected={r.id === activeRouterId}
                                onClick={() => {
                                    switchRouter(r.id)
                                    setOpen(false)
                                }}
                                className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-text/5"
                            >
                                <StatusDot online={r.online} connected={r.connected} />
                                <span className="flex-1 min-w-0">
                                    <span className={`block truncate text-sm ${r.id === activeRouterId ? "text-primary font-medium" : "text-text/80"}`}>
                                        {r.name}
                                    </span>
                                    <span className="block text-xs text-text/40">
                                        {r.online
                                            ? `${r.activeUsers} online · CPU ${Math.round(r.cpu)}%`
                                            : r.connected ? `Offline · last seen ${r.lastSeen || "never"}` : "Not connected"}
                                        {!r.isActive && " · inactive"}
                                    </span>
                                </span>
                                {r.id === activeRouterId && <CheckIcon size={14} className="text-primary shrink-0" />}
                            </button>
                        ))}
                    </div>
                    <div className="mt-1 pt-1">
                        <button
                            type="button"
                            onClick={() => {
                                setOpen(false)
                                setAdding(true)
                            }}
                            className="w-full flex items-center gap-2 min-h-11 px-3 text-sm text-primary hover:bg-text/5"
                        >
                            <PlusIcon size={14} weight="bold" /> Add new router
                        </button>
                    </div>
                </div>
            )}

            <Modal open={adding} onClose={() => setAdding(false)}>
                {adding && (
                    <PageBoundary><AddRouterFlow
                        start="create"
                        onConnected={() => setAdding(false)}
                        footer={({ step, busy, submit }) => (
                            <div className="flex justify-end gap-2">
                                <button onClick={() => setAdding(false)} className="h-11 px-4 rounded-lg bg-pale">
                                    {step === "create" ? "Cancel" : "Finish later"}
                                </button>
                                {step === "create" && (
                                    <button onClick={submit} disabled={busy} className="h-11 px-4 rounded-lg bg-primary text-paper disabled:opacity-60">
                                        {busy ? "Creating…" : "Create router"}
                                    </button>
                                )}
                            </div>
                        )}
                    /></PageBoundary>
                )}
            </Modal>
        </div>
    )
}

export default RouterSwitcher
