import {
    ChartBarIcon, CoinsIcon, CreditCardIcon, GearSixIcon, GlobeIcon, HandCoinsIcon, HeadsetIcon, HouseIcon,
    MoneyWavyIcon, NetworkIcon, PackageIcon, ReceiptIcon, ShieldIcon, UsersIcon,
} from "@phosphor-icons/react"
import SideNav, { type NavGroup } from "./SideNav"
import { useAuthStore } from "../store/auth"
import { MANAGER_ROLE } from "../api/agent"

const collections = { to: "/admin/collections", label: "Collections", icon: <HandCoinsIcon weight="fill" size={18} /> }

const vouchers = { to: "/admin/vouchers", label: "Vouchers", icon: <ReceiptIcon weight="fill" size={18} /> }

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
            { to: "/admin/router", label: "Router", icon: <NetworkIcon weight="fill" size={18} /> },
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
    // Hotspot Managers collect cash and look at vouchers.
    return <SideNav groups={role === MANAGER_ROLE ? [{ items: [collections, vouchers] }] : groups} onNavigate={onNavigate} />
}

export default Sidebar
