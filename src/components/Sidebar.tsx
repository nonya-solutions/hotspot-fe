import { ReactNode, useState } from "react"
import {
    CaretDownIcon, CaretUpIcon, CoinsIcon, CreditCardIcon, DatabaseIcon,
    GearSixIcon, GlobeIcon, HandCoinsIcon, HeadsetIcon, HouseIcon, MoneyWavyIcon,
    NetworkIcon, PackageIcon, ReceiptIcon, ShieldIcon, UserIcon, UsersIcon,
} from "@phosphor-icons/react"
import List from "./List"
import { useLocation, useNavigate } from "react-router"
import { useAuthStore } from "../store/auth"
import { MANAGER_ROLE } from "../api/agent"

interface LinkI {
    path: string
    action?: () => void
    label: string
    icon: ReactNode | string
    children?: LinkI[]
}

const BASE_URL = `/admin`

const links: LinkI[] = [
    { path: "", label: "Dashboard", icon: <HouseIcon weight="fill" size={18} /> },
    { path: "router", label: "Router", icon: <NetworkIcon weight="fill" size={18} /> },
    { path: "analytics", label: "Usage Analytics", icon: <DatabaseIcon weight="fill" size={18} /> },
    { path: "support", label: "Support Hub", icon: <HeadsetIcon weight="fill" size={18} /> },
    { path: "sales", label: "Sales", icon: <CoinsIcon weight="fill" size={18} /> },
    { path: "collections", label: "Collections", icon: <HandCoinsIcon weight="fill" size={18} /> },
    {
        path: "users",
        label: "User Management",
        icon: <UsersIcon weight="fill" size={18} />,
        children: [
            { path: "users", label: "Users", icon: <UserIcon weight="fill" size={18} /> },
            { path: "roles", label: "Roles", icon: <ShieldIcon weight="fill" size={18} /> },
        ],
    },
    { path: "packages", label: "Packages", icon: <PackageIcon weight="fill" size={18} /> },
    { path: "transactions", label: "Transactions", icon: <CreditCardIcon weight="fill" size={18} /> },
    { path: "disbursements", label: "Disbursements", icon: <MoneyWavyIcon weight="fill" size={18} /> },
    { path: "vouchers", label: "Vouchers", icon: <ReceiptIcon weight="fill" size={18} /> },
    { path: "remote", label: "Remote Access", icon: <GlobeIcon weight="fill" size={18} /> },
    { path: "settings", label: "Settings", icon: <GearSixIcon weight="fill" size={18} /> },
]

interface LinkProps extends LinkI {
    onNavigate?: () => void
}

const Link = (l: LinkProps) => {
    const [open, setOpen] = useState(false)
    const { pathname } = useLocation()
    const navigate = useNavigate()

    const handlePress = () => {
        if (l.children) {
            setOpen(o => !o)
        } else {
            if (l.action) {
                l.action()
            } else {
                navigate(l.path)
                l.onNavigate?.()
            }
        }
    }

    const isActive = pathname === l.path && pathname !== BASE_URL && !l.children

    return (
        <>
            <div
                onClick={handlePress}
                className={`justify-between flex cursor-pointer items-center gap-3 h-11 px-3.5 rounded-lg transition-colors ${isActive ? "bg-primary/10 text-primary font-medium" : "text-text/75 hover:bg-text/[0.05] hover:text-text"}`}
            >
                <div className="flex items-center gap-3">
                    {l.icon}
                    <span className="text-sm">{l.label}</span>
                </div>
                {l.children && (
                    <button>
                        {open ? <CaretUpIcon size={15} weight="fill" /> : <CaretDownIcon size={15} weight="fill" />}
                    </button>
                )}
            </div>
            {open && (
                <List
                    className="ml-4"
                    items={l.children || []}
                    render={(item, index) => (
                        <Link
                            {...item}
                            path={`${BASE_URL}/${item.path}`}
                            key={index}
                            onNavigate={l.onNavigate}
                        />
                    )}
                />
            )}
        </>
    )
}

interface SidebarProps {
    onNavigate?: () => void
}

const Sidebar = ({ onNavigate }: SidebarProps) => {
    const role = useAuthStore(s => s.user?.role)
    // Hotspot Managers only have the collections view.
    const items = role === MANAGER_ROLE ? links.filter(l => l.path === "collections") : links
    return (
        <div className="p-3 w-full">
            <List
                className="flex flex-col gap-1"
                items={items}
                render={(item, index) => (
                    <Link
                        {...item}
                        path={`${BASE_URL}/${item.path}`}
                        key={index}
                        onNavigate={onNavigate}
                    />
                )}
            />
        </div>
    )
}

export default Sidebar
