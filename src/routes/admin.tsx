import { lazyPage, preloadCurrent } from "../utils/lazyPage"
import { Navigate, Route, Routes } from "react-router"
import { AGENT_ROLE, MANAGER_ROLE } from "../api/agent"
import { SUPER_ADMIN } from "../components/roles"
import { useQuery } from "@tanstack/react-query"
import Modal from "../components/Modal"
import { useNeedsPhone } from "../hooks/needsPhone"
import PageBoundary from "../components/PageBoundary"
import { useAuthStore, useVisiting } from "../store/auth"
import { routerApi, unwrap } from "../api/routers"

const dashboard = lazyPage(() => import("../pages/admin/dashboard"))
const Router = lazyPage(() => import("../pages/admin/router"))
const analytics = lazyPage(() => import("../pages/admin/analytics"))
const support = lazyPage(() => import("../pages/admin/support"))
const sales = lazyPage(() => import("../pages/admin/sales"))
const users = lazyPage(() => import("../pages/admin/users"))
const collections = lazyPage(() => import("../pages/admin/collections"))
const packages = lazyPage(() => import("../pages/admin/packages"))
const transactions = lazyPage(() => import("../pages/admin/transactions"))
const disbursements = lazyPage(() => import("../pages/admin/disbursements"))
const Vouchers = lazyPage(() => import("../pages/admin/vouchers"))
const remote = lazyPage(() => import("../pages/admin/remote"))
const PPPoE = lazyPage(() => import("../pages/admin/pppoe"))
const settings = lazyPage(() => import("../pages/admin/settings"))
const Roles = lazyPage(() => import("../pages/admin/roles"))
const profile = lazyPage(() => import("../pages/admin/profile"))
const AgentSales = lazyPage(() => import("../pages/agent/sales"))
const AgentVouchers = lazyPage(() => import("../pages/agent/vouchers"))
preloadCurrent({ "": dashboard, router: Router, analytics, support, sales, users, collections, packages, transactions, disbursements, vouchers: Vouchers, remote, pppoe: PPPoE, settings, roles: Roles, profile, "my-sales": AgentSales, "my-vouchers": AgentVouchers })

const AddRouterFlow = lazyPage(() => import("../components/AddRouterFlow"))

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
    // Hotspot Managers view collections, vouchers and routers (and their own profile),
    // and sell like an agent: their own sales and vouchers.
    if (user?.role === MANAGER_ROLE) return (
        <Routes>
            <Route path="/collections" Component={collections} />
            <Route path="/vouchers" element={<Vouchers readOnly />} />
            <Route path="/router" element={<Router readOnly />} />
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
                <Route path="/router" element={<Router />} />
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
                    <PageBoundary><AddRouterFlow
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
                    /></PageBoundary>
                )}
            </Modal>
        </>
    )
}

export default Admin
