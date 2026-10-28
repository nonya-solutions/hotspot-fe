import { Route, Routes } from "react-router"
import dashboard from "../pages/admin/dashboard"
import router, { Router } from "../pages/admin/router"
import analytics from "../pages/admin/analytics"
import support from "../pages/admin/support"
import sales from "../pages/admin/sales"
import users from "../pages/admin/users"
import packages from "../pages/admin/packages"
import transactions from "../pages/admin/transactions"
import disbursements from "../pages/admin/disbursements"
import vouchers from "../pages/admin/vouchers"
import remote from "../pages/admin/remote"
import settings from "../pages/admin/settings"
import Roles from "../pages/admin/roles"
import profile from "../pages/admin/profile"
import { useMutation, useQuery } from "@tanstack/react-query"
import { useState, useEffect } from "react"
import { toast } from "react-toastify"
import { Get, Post } from "../api"
import Loader from "../components/Loader"
import Modal from "../components/Modal"
import { useAuthStore } from "../store/auth"

const DEVICE_MODE_CMD = "/system device-mode update mode=advanced"

const admin = () => {
    const { lock, setLock, token, logout } = useAuthStore()
    const [name, setName] = useState("")
    const [step, setStep] = useState(0)
    const [connectionCmd, setConnectionCmd] = useState("")

    // Polls router status every 5 seconds automatically
    const connectionCheck = useQuery({
        queryKey: ["hasRouter"],
        queryFn: () => (token ? Get<any>("router/check") : null),
        retry: false,
        refetchInterval: lock ? 5000 : 0,
    })

    useEffect(() => {
        const data = connectionCheck?.data?.data

        if (!data) return

        if (data?.connected) {
            setLock(false)
        } else if (data?.hasRouter) {
            setConnectionCmd(data?.cmd ?? "")
            setStep(1)
            setLock(true)
        } else {
            setStep(0)
            setLock(true)
        }
    }, [connectionCheck?.data])

    const mutation = useMutation({
        mutationFn: () => Post<any, Pick<Router, "name">>("router", { name }),
        onSuccess: (res) => {
            const cmd = res?.data?.cmd

            if (!cmd) {
                toast("Router was created, but no connection command was returned. Contact support.")
                return
            }

            setConnectionCmd(cmd)
            toast("Router created successfully")
            setStep(1)
        },
        onError: (error: any) => {
            const message = error?.response?.data?.message || "Couldn't create the router. Please try again."
            toast(message)
        },
    })

    const handleCopyCmd = async () => {
        if (!connectionCmd) return
        try {
            await navigator.clipboard.writeText(connectionCmd)
            toast("Copied to clipboard")
        } catch {
            toast("Couldn't copy automatically — please copy it manually")
        }
    }

    const handleCopyDisclaimerCmd = async () => {
        try {
            await navigator.clipboard.writeText(DEVICE_MODE_CMD)
            toast("Copied to clipboard")
        } catch {
            toast("Couldn't copy automatically — please copy it manually")
        }
    }

    const handleCreateRouter = () => {
        if (name?.trim()?.length < 5) {
            toast("Please enter a router name with at least 5 characters")
            return
        }
        mutation?.mutate()
    }

    return (
        <>
            <Routes>
                <Route path="/" Component={dashboard} />
                <Route path="/router" Component={router} />
                <Route path="/analytics" Component={analytics} />
                <Route path="support" Component={support} />
                <Route path="/profile" Component={profile} />
                <Route path="/sales" Component={sales} />
                <Route path="/users" Component={users} />
                <Route path="/packages" Component={packages} />
                <Route path="/transactions" Component={transactions} />
                <Route path="/disbursements" Component={disbursements} />
                <Route path="/vouchers" Component={vouchers} />
                <Route path="/remote" Component={remote} />
                <Route path="/roles" Component={Roles} />
                <Route path="/settings" Component={settings} />
            </Routes>

            <Modal
                actions={
                    step === 0 ? (
                        <>
                            <button onClick={logout} className="h-12 px-4 rounded bg-pale">
                                Log out
                            </button>
                            <button onClick={handleCreateRouter} className="px-4 h-12 rounded bg-primary text-paper">
                                <Loader loading={mutation?.isPending}>Create router</Loader>
                            </button>
                        </>
                    ) : (
                        <>
                            <button onClick={logout} className="h-12 px-4 rounded bg-pale">
                                Log out
                            </button>
                            <div className="flex items-center gap-2 h-12 px-4 text-sm text-text/60">
                                <Loader loading={connectionCheck?.isFetching}>Checking connection...</Loader>
                            </div>
                        </>
                    )
                }
                open={lock}
            >
                {step == 0 ? (
                    <div>
                        <p className="text-sm text-text/50 mb-1">Step 1 of 2</p>
                        <h3 className="text-2xl">Set up your router</h3>
                        <p className="mb-8 mt-2 text-sm text-text/50">
                            Before you continue, give your router or network a name. You can change this later in settings.
                        </p>
                        <label className="block mb-1 text-sm">Router or network name</label>
                        <input
                            value={name}
                            onChange={(e) => setName(e?.currentTarget?.value)}
                            className="outline-0 px-4 h-12 border border-text/10 w-full rounded"
                            type="text"
                            placeholder="e.g. Main Office Router"
                        />
                    </div>
                ) : (
                    <div>
                        <p className="text-sm text-text/50 mb-1">Step 2 of 2</p>
                        <h3 className="text-2xl mb-4">Connect your router</h3>

                        {/* Device Mode Disclaimer Box */}
                        <div className="mb-6 p-4 bg-pale/60 border border-text/10 rounded text-sm text-text/80">
                            <p className="mb-3 text-text/60">Run this command first to enable advanced mode on your MikroTik router:</p>
                            <div className="flex gap-2">
                                <input
                                    readOnly
                                    value={DEVICE_MODE_CMD}
                                    className="outline-0 px-4 h-12 border border-text/10 w-full rounded font-mono text-sm "
                                    type="text"
                                />
                                <button
                                    onClick={handleCopyDisclaimerCmd}
                                    type="button"
                                    className="h-12 border border-text/10 px-4 rounded bg-pale whitespace-nowrap hover:bg-pale/80"
                                >
                                    Copy
                                </button>
                            </div>
                        </div>

                        {connectionCmd ? (
                            <p className="mb-6 text-sm text-text/50">
                                Copy the command below and paste it into your MikroTik router's terminal. We'll automatically detect when it connects.
                            </p>
                        ) : (
                            <p className="mb-6 text-sm text-text/50">
                                We couldn't load your connection command. Waiting for command data...
                            </p>
                        )}
                        <label className="block mb-1 text-sm">Connection command</label>
                        <div className="flex gap-2">
                            <input
                                readOnly
                                value={connectionCmd}
                                placeholder={connectionCmd ? undefined : "Not available yet"}
                                className="outline-0 px-4 h-12 border border-text/10 w-full rounded font-mono text-sm"
                                type="text"
                            />
                            <button
                                onClick={handleCopyCmd}
                                disabled={!connectionCmd}
                                type="button"
                                className="h-12 px-4 rounded bg-pale whitespace-nowrap disabled:opacity-50"
                            >
                                Copy
                            </button>
                        </div>
                    </div>
                )}
            </Modal>
        </>
    )
}

export default admin