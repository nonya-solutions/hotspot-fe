import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { CheckCircleIcon } from "@phosphor-icons/react"
import { useEffect, useState } from "react"
import { toast } from "react-toastify"
import { routerApi, routerKeys, unwrap, useSwitchRouter } from "../api/routers"

const DEVICE_MODE_CMD = "/system device-mode update mode=advanced"

const copy = async (text: string) => {
    try {
        await navigator.clipboard.writeText(text)
        toast("Copied to clipboard")
    } catch {
        toast("Couldn't copy automatically — please copy it manually")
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
                className="outline-0 px-4 h-12 border border-text/10 w-full rounded font-mono text-sm bg-transparent"
                type="text"
            />
            <button
                onClick={() => copy(value)}
                disabled={!value}
                type="button"
                className="h-12 px-4 rounded bg-pale whitespace-nowrap disabled:opacity-50"
            >
                Copy
            </button>
        </div>
    </div>
)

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
    const queryClient = useQueryClient()
    const switchRouter = useSwitchRouter()

    const status = useQuery({
        queryKey: ["routers", "connect-status"],
        queryFn: () => unwrap(routerApi.check()),
        enabled: step === "connect",
        refetchInterval: q => (!poll || q.state.data?.connected ? false : 5000),
        refetchIntervalInBackground: false,
        retry: false,
    })

    const connected = Boolean(status.data?.connected)
    const cmd = status.data?.cmd || createdCmd

    useEffect(() => {
        if (step !== "connect" || !connected) return
        queryClient.invalidateQueries({ queryKey: ["routers"] })
        toast(`${status.data?.routerName ?? "Router"} is connected`)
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
            toast("Router created — now run the command on it")
            setStep("connect")
        },
        onError: (e: Error) => toast(e.message || "Couldn't create the router. Please try again."),
    })

    const submit = () => {
        if (name.trim().length < 3) {
            toast("Please enter a router name with at least 3 characters")
            return
        }
        create.mutate()
    }

    return (
        <div className="flex flex-col gap-5">
            {step === "create" ? (
                <div>
                    <p className="text-sm text-text/50 mb-1">Step 1 of 2</p>
                    <h3 className="text-2xl">Add a router</h3>
                    <p className="mb-6 mt-2 text-sm text-text/50">
                        Give this router or site a name, e.g. the location it serves. You can rename it later.
                    </p>
                    <label className="block mb-1 text-sm">Router or network name</label>
                    <input
                        autoFocus
                        value={name}
                        onChange={(e) => setName(e.currentTarget.value)}
                        onKeyDown={(e) => e.key === "Enter" && submit()}
                        className="outline-0 px-4 h-12 border border-text/10 w-full rounded bg-transparent"
                        type="text"
                        placeholder="e.g. Kansanga Branch"
                    />
                </div>
            ) : (
                <div className="flex flex-col gap-5">
                    <div>
                        <p className="text-sm text-text/50 mb-1">Step 2 of 2</p>
                        <h3 className="text-2xl">
                            Connect {status.data?.routerName ? `"${status.data.routerName}"` : "your router"}
                        </h3>
                        <p className="mt-2 text-sm text-text/50">
                            Open a terminal on the MikroTik (Winbox → New Terminal, or SSH) and run these two
                            commands in order. RouterOS v7 or newer is required.
                        </p>
                    </div>

                    <div className="p-4 bg-pale/60 border border-text/10 rounded flex flex-col gap-2">
                        <p className="text-sm text-text/60">
                            1. Enable advanced device mode (the router asks you to confirm by pressing its reset
                            button or power-cycling it).
                        </p>
                        <CommandField label="Device mode" value={DEVICE_MODE_CMD} />
                    </div>

                    <div className="p-4 bg-pale/60 border border-text/10 rounded flex flex-col gap-2">
                        <p className="text-sm text-text/60">
                            2. Download and apply the configuration. It sets up the VPN, hotspot and firewall and
                            reports back here.
                        </p>
                        <CommandField label="Connection command" value={cmd} />
                    </div>

                    <div className="flex items-center gap-3 text-sm">
                        {connected ? (
                            <span className="flex items-center gap-2 text-primary">
                                <CheckCircleIcon size={18} weight="fill" /> Connected
                            </span>
                        ) : !poll ? (
                            <button
                                type="button"
                                onClick={() => status.refetch()}
                                disabled={status.isFetching}
                                className="h-10 px-4 rounded border border-text/10 disabled:opacity-60"
                            >
                                {status.isFetching ? "Checking…" : "I've run it — check now"}
                            </button>
                        ) : (
                            <span className="flex items-center gap-2 text-text/60">
                                <span className="relative flex h-2.5 w-2.5">
                                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-60" />
                                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-primary" />
                                </span>
                                Waiting for the router to connect… (checking every 5s)
                            </span>
                        )}
                        {status.isError && (
                            <span className="text-danger">{(status.error as Error).message}</span>
                        )}
                    </div>
                </div>
            )}

            {footer?.({ step, busy: create.isPending, submit })}
        </div>
    )
}

export default AddRouterFlow
