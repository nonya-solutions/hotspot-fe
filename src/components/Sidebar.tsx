import {
    ChartBarIcon, ChartLineUpIcon, CoinsIcon, CreditCardIcon, GearSixIcon, GlobeIcon, HandCoinsIcon, HeadsetIcon, HouseIcon,
    MoneyWavyIcon, NetworkIcon, PackageIcon, PlugsConnectedIcon, ReceiptIcon, ShieldIcon, TicketIcon, UsersIcon,
} from "@phosphor-icons/react"
import SideNav, { type NavGroup } from "./SideNav"
import { useAuthStore } from "../store/auth"
import { MANAGER_ROLE } from "../api/agent"
import { pppoeKeys, usePPPoEAccess } from "../api/pppoe"
import { useLive } from "../live/stream"
import { useQueryClient } from "@tanstack/react-query"

const collections = { to: "/admin/collections", label: "Collections", icon: <HandCoinsIcon weight="fill" size={18} /> }

const vouchers = { to: "/admin/vouchers", label: "Vouchers", icon: <ReceiptIcon weight="fill" size={18} /> }

const router = { to: "/admin/router", label: "Router", icon: <NetworkIcon weight="fill" size={18} /> }

const pppoe = { to: "/admin/pppoe", label: "PPPoE", icon: <PlugsConnectedIcon weight="fill" size={18} /> }

// Hotspot Managers collect cash, look at vouchers and routers, and sell like an agent.
const managerGroups: NavGroup[] = [
    { title: "Team", items: [collections, { ...vouchers, label: "All vouchers" }] },
    { title: "Network", items: [router] },
    {
        title: "My selling",
        items: [
            { to: "/admin/my-sales", label: "My sales", icon: <ChartLineUpIcon weight="fill" size={18} /> },
            { to: "/admin/my-vouchers", label: "My vouchers", icon: <TicketIcon weight="fill" size={18} /> },
        ],
    },
]

const groups: NavGroup[] = [
    { items: [{ to: "/admin", label: "Dashboard", icon: <HouseIcon weight="fill" size={18} />, end: true }] },
    {
        title: "Selling",
        items: [
            { to: "/admin/sales", label: "Sales", icon: <CoinsIcon weight="fill" size={18} /> },
            vouchers,
            { to: "/admin/packages", label: "Packages", icon: <PackageIcon weight="fill" size={18} /> },
        ],
    },
    {
        title: "Money",
        items: [
            { to: "/admin/transactions", label: "Transactions", icon: <CreditCardIcon weight="fill" size={18} /> },
            { to: "/admin/disbursements", label: "Disbursements", icon: <MoneyWavyIcon weight="fill" size={18} /> },
            collections,
        ],
    },
    {
        title: "Network",
        items: [
            router,
            { to: "/admin/analytics", label: "Usage Analytics", icon: <ChartBarIcon weight="fill" size={18} /> },
            { to: "/admin/remote", label: "Remote Access", icon: <GlobeIcon weight="fill" size={18} /> },
        ],
    },
    {
        title: "Team",
        items: [
            { to: "/admin/users", label: "Users", icon: <UsersIcon weight="fill" size={18} /> },
            { to: "/admin/roles", label: "Roles", icon: <ShieldIcon weight="fill" size={18} /> },
        ],
    },
    {
        title: "Manage",
        items: [
            { to: "/admin/support", label: "Support Hub", icon: <HeadsetIcon weight="fill" size={18} /> },
            { to: "/admin/settings", label: "Settings", icon: <GearSixIcon weight="fill" size={18} /> },
        ],
    },
]

const Sidebar = ({ onNavigate }: { onNavigate?: () => void }) => {
    const role = useAuthStore(s => s.user?.role)
    const qc = useQueryClient()
    // PPPoE shows only while the super admin has it on for this account.
    const withPPPoE = usePPPoEAccess(Boolean(role) && role !== MANAGER_ROLE)
    useLive(["router"], ev => { if (ev.action === "policy") void qc.invalidateQueries({ queryKey: pppoeKeys.access }) }, 0)
    const all = withPPPoE ? groups.map(g => g.title === "Selling" ? { ...g, items: [...g.items, pppoe] } : g) : groups
    return <SideNav groups={role === MANAGER_ROLE ? managerGroups : all} onNavigate={onNavigate} />
}

export default Sidebar
