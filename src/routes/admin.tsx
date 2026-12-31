import { Navigate, Route, Routes } from "react-router"
import { AGENT_ROLE, MANAGER_ROLE } from "../api/agent"
import { SUPER_ADMIN } from "../components/SuperLayout"
import dashboard from "../pages/admin/dashboard"
import router from "../pages/admin/router"
import analytics from "../pages/admin/analytics"
import support from "../pages/admin/support"
import sales from "../pages/admin/sales"
import users from "../pages/admin/users"
import collections from "../pages/admin/collections"
import packages from "../pages/admin/packages"
import transactions from "../pages/admin/transactions"
import disbursements from "../pages/admin/disbursements"
import Vouchers from "../pages/admin/vouchers"
import remote from "../pages/admin/remote"
import PPPoE from "../pages/admin/pppoe"
import settings from "../pages/admin/settings"
import Roles from "../pages/admin/roles"
import profile from "../pages/admin/profile"
import AgentSales from "../pages/agent/sales"
import AgentVouchers from "../pages/agent/vouchers"
import { useQuery } from "@tanstack/react-query"
import Modal from "../components/Modal"
import { useNeedsPhone } from "../components/PhoneGate"
import AddRouterFlow from "../components/AddRouterFlow"
import { useAuthStore, useVisiting } from "../store/auth"
import { routerApi, unwrap } from "../api/routers"

/**
 * First-run gate. It blocks the dashboard only until the account has at
 * least one connected router:
 *   - no routers yet        -> "add a router" step, no polling at all
 *   - routers, none online  -> connect step; AddRouterFlow polls every 5s
 *                              only while that step is on screen
 *   - any router connected  -> no gate and no polling; per-router state is
 *                              shown on the pages via the header switcher
 * The status is fetched once per session (and re-fetched only when a
 * router is added or connects), instead of every 5 seconds.
 */
const Admin = () => {
    const { token, user, logout } = useAuthStore()

    const gate = useQuery({
        queryKey: ["routers", "gate"],
        queryFn: () => unwrap(routerApi.check()),
        enabled: Boolean(token) && user?.role !== SUPER_ADMIN && user?.role !== AGENT_ROLE && user?.role !== MANAGER_ROLE,
        retry: false,
        staleTime: Infinity,
    })

    // One question at a time: the phone number comes first (PhoneGate).
    const needsPhone = useNeedsPhone()
    // A visiting super admin looks around without connecting a router.
    const visiting = useVisiting()
    const status = gate.data
    const locked = Boolean(status) && !status!.anyConnected && !needsPhone && !visiting
    const start = status && status.routerCount > 0 ? "connect" : "create"

    // Super admins have no tenant workspace; send them to the console.
    if (user?.role === SUPER_ADMIN) return <Navigate to="/super" replace />
    // Agents sell from their own portal; the owner's dashboard isn't theirs.
    if (user?.role === AGENT_ROLE) return <Navigate to="/agent" replace />
    // Hotspot Managers view collections and vouchers (and their own profile),
    // and sell like an agent: their own sales and vouchers.
    if (user?.role === MANAGER_ROLE) return (
        <Routes>
            <Route path="/collections" Component={collections} />
            <Route path="/vouchers" element={<Vouchers readOnly />} />
            <Route path="/my-sales" Component={AgentSales} />
            <Route path="/my-vouchers" Component={AgentVouchers} />
            <Route path="/profile" Component={profile} />
            <Route path="*" element={<Navigate to="/admin/collections" replace />} />
        </Routes>
    )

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
                <Route path="/collections" Component={collections} />
                <Route path="/packages" Component={packages} />
                <Route path="/transactions" Component={transactions} />
                <Route path="/disbursements" Component={disbursements} />
                <Route path="/vouchers" element={<Vouchers />} />
                <Route path="/remote" Component={remote} />
                <Route path="/pppoe" Component={PPPoE} />
                <Route path="/roles" Component={Roles} />
                <Route path="/settings" Component={settings} />
            </Routes>

            <Modal open={locked}>
                {locked && (
                    <AddRouterFlow
                        key={start}
                        start={start}
                        onConnected={() => gate.refetch()}
                        footer={({ step, busy, submit }) => (
                            <div className="flex justify-end gap-2">
                                <button onClick={logout} className="h-12 px-4 rounded bg-pale">
                                    Log out
                                </button>
                                {step === "create" && (
                                    <button onClick={submit} disabled={busy} className="px-4 h-12 rounded bg-primary text-paper disabled:opacity-60">
                                        {busy ? "Creating…" : "Create router"}
                                    </button>
                                )}
                            </div>
                        )}
                    />
                )}
            </Modal>
        </>
    )
}

export default Admin
