import { isLive } from "../live/stream"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ArrowRightIcon, CheckCircleIcon, CheckIcon, PlayCircleIcon } from "@phosphor-icons/react"
import Modal from "./Modal"
import { useEffect, useState } from "react"
import { routerApi, routerKeys, unwrap, useSwitchRouter, SetupProgress } from "../api/routers"
import { notifyError, notifySuccess } from "../utils/notify"
import PageBoundary from "./PageBoundary"
import RouterLocationCard from "./RouterLocationCard"
import { lazyPage } from "../utils/lazyPage"

const SetupAssistant = lazyPage(() => import("./setup/SetupAssistant"))

const DEVICE_MODE_CMD = "/system device-mode update mode=advanced"

const copy = async (text: string) => {
    try {
        await navigator.clipboard.writeText(text)
        notifySuccess("Copied to clipboard")
    } catch {
        notifyError("Couldn't copy automatically — please copy it manually")
    }
}

const CommandField = ({ label, value }: { label: string; value: string }) => (
    <div>
        <label className="block mb-1 text-sm">{label}</label>
        <div className="flex gap-2">
            <input
                readOnly
                value={value}
                placeholder={value ? undefined : "Not available yet"}
                className="outline-0 px-4 h-12 w-full rounded-lg font-mono text-sm bg-field"
                type="text"
            />
            {/* Only offered once there is something to copy. */}
            {value && (
                <button
                    onClick={() => copy(value)}
                    type="button"
                    className="h-12 px-4 rounded-lg bg-pale whitespace-nowrap"
                >
                    Copy
                </button>
            )}
        </div>
    </div>
)

const clock = (secs: number) => {
    const m = Math.floor(secs / 60)
    const s = Math.max(0, Math.floor(secs % 60))
    return `${m}:${s.toString().padStart(2, "0")}`
}

const humanDuration = (secs: number) => {
    const m = Math.floor(secs / 60)
    const s = Math.floor(secs % 60)
    return m > 0 ? `${m}m ${s}s` : `${s}s`
}

/**
 * Live setup progress: each stage ticks off as the router reports it, and
 * the clock runs until the backend has actually reached the router.
 * The clock is re-synced from the server on every poll and ticks locally
 * in between.
 */
const SetupProgressView = ({ setup, fetchedAt }: { setup: SetupProgress; fetchedAt: number }) => {
    const [now, setNow] = useState(Date.now())
    useEffect(() => {
        if (setup.done) return
        const t = setInterval(() => setNow(Date.now()), 1000)
        return () => clearInterval(t)
    }, [setup.done])

    const elapsed = setup.done
        ? setup.elapsedSeconds
        : setup.elapsedSeconds + Math.max(0, (now - fetchedAt) / 1000)

    return (
        <div className="rounded-lg bg-pale/60 p-4">
            <div className="flex items-baseline justify-between mb-4">
                <p className="text-sm font-medium">
                    {setup.done ? "Router connected" : "Setting up your router…"}
                </p>
                <p className={`font-mono text-sm tabular-nums ${setup.done ? "text-primary" : "text-text/75"}`}>
                    {setup.done ? `in ${humanDuration(elapsed)}` : clock(elapsed)}
                </p>
            </div>
            <ol className="flex flex-col gap-3">
                {setup.steps.map((label, i) => {
                    const n = i + 1
                    const done = setup.stage >= n
                    const current = !done && setup.stage === i
                    return (
                        <li key={label} className="flex items-center gap-3 text-sm">
                            <span
                                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                                    done ? "bg-primary text-white" : current ? "bg-primary/15" : "bg-text/[0.06]"
                                }`}
                            >
                                {done ? (
                                    <CheckIcon size={13} weight="bold" />
                                ) : current ? (
                                    <span className="h-2.5 w-2.5 rounded-full bg-primary animate-pulse" />
                                ) : (
                                    <span className="h-1.5 w-1.5 rounded-full bg-text/25" />
                                )}
                            </span>
                            <span className={done ? "text-text" : current ? "text-text" : "text-text/75"}>{label}</span>
                            {current && <span className="ml-auto text-xs text-text/75">in progress</span>}
                        </li>
                    )
                })}
            </ol>
            {!setup.done && elapsed > 300 && (
                <p className="mt-4 text-xs text-text/75">
                    This is taking longer than usual. On the router, run{" "}
                    <code className="font-mono">/file print detail where name=hsmgr-setup.txt</code> to see where it stopped.
                </p>
            )}
        </div>
    )
}

export interface AddRouterFlowProps {
    /**
     * "create": start at the name step. "connect": the active router
     * already exists but has not connected; show its command.
     */
    start: "create" | "connect"
    /** Called once the router reports in over the VPN. */
    onConnected?: () => void
    /**
     * Poll for the connection every 5s while waiting (default). Pass false
     * where the router may stay offline for long, e.g. the router page;
     * a "Check now" button is shown instead.
     */
    poll?: boolean
    /** Rendered under the step content, e.g. Cancel / Log out buttons. */
    footer?: (state: { step: "create" | "connect"; busy: boolean; submit: () => void }) => React.ReactNode
}

/**
 * Create a router, show its connection commands, and wait for it to
 * connect. Polls GET /router/check every 5s ONLY while the connect step
 * is on screen and the router has not connected - nowhere else.
 */
const AddRouterFlow = ({ start, onConnected, footer, poll = true }: AddRouterFlowProps) => {
    const [step, setStep] = useState<"create" | "connect">(start)
    const [name, setName] = useState("")
    const [createdCmd, setCreatedCmd] = useState("")
    const [guide, setGuide] = useState(false)
    const queryClient = useQueryClient()
    const switchRouter = useSwitchRouter()

    const status = useQuery({
        queryKey: ["routers", "connect-status"],
        queryFn: () => unwrap(routerApi.check()),
        enabled: step === "connect",
        // Fast while a setup is running (live progress), every 5s while
        // waiting for the command to be run, not at all once connected.
        refetchInterval: q => {
            const d = q.state.data
            // Setup stages arrive on the live stream; poll slowly as a fallback.
            if (d?.setup && !d.setup.done) return isLive() ? 15_000 : 3000
            if (!poll || d?.connected) return false
            return 5000
        },
        refetchIntervalInBackground: false,
        retry: false,
    })

    const setup = status.data?.setup
    // Finished = the backend reached the router. Routers set up before
    // progress tracking existed have no setup info: fall back to the
    // registration callback.
    const connected = setup ? setup.done : Boolean(status.data?.connected)
    const registered = Boolean(status.data?.connected)
    const cmd = status.data?.cmd || createdCmd

    useEffect(() => {
        if (step !== "connect" || !connected) return
        queryClient.invalidateQueries({ queryKey: ["routers"] })
        notifySuccess(`${status.data?.routerName ?? "Router"} is connected`)
        setGuide(false)
        onConnected?.()
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [connected, step])

    const create = useMutation({
        mutationFn: () => unwrap(routerApi.create(name.trim())),
        onSuccess: async (data) => {
            setCreatedCmd(data.cmd)
            // Refresh the list AND the first-run gate before switching. The
            // switch re-mounts <main> (Layout keys it on the router id), which
            // re-mounts this flow with the gate's `start`; a stale gate
            // (routerCount 0) would drop the user back on the name step.
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: routerKeys.list }),
                queryClient.invalidateQueries({ queryKey: ["routers", "gate"] }),
            ])
            switchRouter(data.id)
            queryClient.removeQueries({ queryKey: ["routers", "connect-status"] })
            notifySuccess("Router created — now run the command on it")
            setStep("connect")
        },
        onError: (e: Error) => notifyError(e.message || "Couldn't create the router. Please try again."),
    })

    // Setup progress / waiting state: under the commands, and on the
    // guide's last step so the guide never has to be closed to see it.
    const statusView = (
        <>
            {setup && setup.stage > 0 && (
                <SetupProgressView setup={setup} fetchedAt={status.dataUpdatedAt} />
            )}

            {setup && !setup.done && registered && onConnected && (
                <button
                    type="button"
                    onClick={() => onConnected()}
                    className="self-start h-10 px-4 rounded-lg text-sm bg-text/[0.04] hover:bg-text/[0.07]"
                >
                    Continue to the dashboard
                </button>
            )}

            <div className="flex items-center gap-3 text-sm">
                {setup && setup.stage > 0 ? null : connected ? (
                    <span className="flex items-center gap-2 text-primary">
                        <CheckCircleIcon size={18} weight="fill" /> Connected
                    </span>
                ) : !poll ? (
                    <button
                        type="button"
                        onClick={() => status.refetch()}
                        disabled={status.isFetching}
                        className="h-10 px-4 rounded-lg disabled:opacity-60 bg-text/[0.04]"
                    >
                        {status.isFetching ? "Checking…" : "I've run it — check now"}
                    </button>
                ) : (
                    <span className="flex items-center gap-2 text-text/75">
                        <span className="relative flex h-2.5 w-2.5">
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-60" />
                            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-primary" />
                        </span>
                        Waiting for the router to connect… (checking every 5s)
                    </span>
                )}
            </div>

            {/* The setup keeps the last LAN port out of the hotspot (step 6c). */}
            <p className="text-xs text-text/75">
                Plug access points into port 2, not the last port. The last port is kept for managing the router, so customers there see no login page.
            </p>
        </>
    )

    const submit = () => {
        if (name.trim().length < 3) {
            notifyError("Please enter a router name with at least 3 characters")
            return
        }
        create.mutate()
    }

    return (
        <div className="flex flex-col gap-5">
            {step === "create" ? (
                <div>
                    <p className="text-sm text-text/75 mb-1">Step 1 of 2</p>
                    <h3 className="text-2xl">Add a router</h3>
                    <p className="mb-6 mt-2 text-sm text-text/75">
                        Choose any name that helps you recognise this router. It is not an address or location, and you can change it later.
                    </p>
                    <label className="block mb-1 text-sm">Router name</label>
                    <input
                        autoFocus
                        value={name}
                        onChange={(e) => setName(e.currentTarget.value)}
                        onKeyDown={(e) => e.key === "Enter" && submit()}
                        className="outline-0 px-4 h-12 w-full rounded-lg bg-field focus:ring-2 focus:ring-primary/30"
                        type="text"
                        placeholder="e.g. Router 1 or Main WiFi"
                    />
                </div>
            ) : (
                <div className="flex flex-col gap-5">
                    <div>
                        <p className="text-sm text-text/75 mb-1">Step 2 of 2</p>
                        <h3 className="text-2xl">
                            Connect {status.data?.routerName ? `"${status.data.routerName}"` : "your router"}
                        </h3>
                        <p className="mt-2 text-sm text-text/75">
                            Run these two commands in a terminal on the router (WinBox → New Terminal, WebFig → Terminal, or
                            SSH). RouterOS v7 or newer.
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={() => setGuide(true)}
                        className="group flex items-center gap-3 rounded-lg bg-primary/[0.08] px-4 py-3 text-left transition-colors hover:bg-primary/[0.13]"
                    >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
                            <PlayCircleIcon size={20} weight="fill" />
                        </span>
                        <span className="min-w-0 flex-1">
                            <span className="block text-sm font-medium">New to MikroTik? Get set up with a guide</span>
                            <span className="block text-xs text-text/75">From your phone or a computer, with short clips of what to tap or click</span>
                        </span>
                        <ArrowRightIcon size={16} className="shrink-0 text-primary transition-transform group-hover:translate-x-0.5" />
                    </button>

                    <div className="flex flex-col gap-2">
                        <p className="text-sm text-text/75">
                            1. Turn on advanced mode, then confirm by pressing the reset button once (don't hold it) or
                            power-cycling the router.
                        </p>
                        <CommandField label="Advanced mode command" value={DEVICE_MODE_CMD} />
                    </div>
                    <div className="flex flex-col gap-2">
                        <p className="text-sm text-text/75">2. After it restarts, connect it to NonyFi.</p>
                        <CommandField label="Connection command" value={cmd} />
                    </div>

                    {statusView}

                    {/* The router page asks for itself (poll is off there). */}
                    {poll && <RouterLocationCard routerId={status.data?.routerId} />}

                    <Modal
                        open={guide}
                        onClose={() => setGuide(false)}
                        className="!w-[min(96vw,84rem)] !max-w-none h-[94dvh] !max-h-[94dvh] !p-3 sm:!p-6"
                    >
                        {guide && (
                            <PageBoundary><SetupAssistant
                                routerName={status.data?.routerName}
                                modeCmd={DEVICE_MODE_CMD}
                                connectCmd={cmd}
                                renderCommand={(label, value) => <CommandField label={label} value={value} />}
                                status={statusView}
                                onClose={() => setGuide(false)}
                            /></PageBoundary>
                        )}
                    </Modal>
                </div>
            )}

            {footer?.({ step, busy: create.isPending, submit })}
        </div>
    )
}

export default AddRouterFlow
