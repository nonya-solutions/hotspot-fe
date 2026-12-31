import { ReactNode, useState } from "react"
import NotificationBell from "./NotificationBell"
import ThemeToggle from "./ThemeToggle"
import AccountSheet from "./AccountSheet"
import Avatar from "./Avatar"
import { Link, Navigate, useNavigate } from "react-router"
import {
    BuildingsIcon, ChartLineUpIcon, MapTrifoldIcon, LifebuoyIcon, ListIcon, MoneyWavyIcon, NetworkIcon, PowerIcon, SlidersHorizontalIcon, WalletIcon, ChatTextIcon, EnvelopeSimpleIcon, GearSixIcon, FlaskIcon, PaperPlaneTiltIcon, UserIcon,
} from "@phosphor-icons/react"
import Logo from "./Logo"
import SideNav, { type NavGroup } from "./SideNav"
import PageTransition from "./PageTransition"
import Switch from "./Switch"
import { useUiPrefs } from "../store/ui"
import Modal from "./Modal"
import { useAuthStore } from "../store/auth"

export const SUPER_ADMIN = "super-admin"

const groups: NavGroup[] = [
    {
        items: [
            { to: "/super", label: "Overview", icon: <ChartLineUpIcon weight="fill" size={18} />, end: true },
        ],
    },
    {
        title: "Customers",
        items: [
            { to: "/super/tenants", label: "Tenants", icon: <BuildingsIcon weight="fill" size={18} /> },
            { to: "/super/support", label: "Support", icon: <LifebuoyIcon weight="fill" size={18} /> },
        ],
    },
    {
        title: "Money",
        items: [
            { to: "/super/wallet", label: "Wallet", icon: <WalletIcon weight="fill" size={18} /> },
            { to: "/super/payouts", label: "Payouts", icon: <MoneyWavyIcon weight="fill" size={18} /> },
        ],
    },
    {
        title: "Network",
        items: [
            { to: "/super/routers", label: "Routers", icon: <NetworkIcon weight="fill" size={18} /> },
            { to: "/super/map", label: "Map", icon: <MapTrifoldIcon weight="fill" size={18} /> },
        ],
    },
    {
        title: "Messages",
        items: [
            { to: "/super/messages", label: "Message delivery", icon: <EnvelopeSimpleIcon weight="fill" size={18} /> },
            { to: "/super/sms", label: "SMS providers", icon: <ChatTextIcon weight="fill" size={18} /> },
            { to: "/super/testing", label: "Testing", icon: <PaperPlaneTiltIcon weight="fill" size={18} /> },
        ],
    },
    {
        title: "Platform",
        items: [
            { to: "/super/policy", label: "Platform policy", icon: <SlidersHorizontalIcon weight="fill" size={18} /> },
            { to: "/super/settings", label: "Server settings", icon: <GearSixIcon weight="fill" size={18} /> },
            { to: "/super/development", label: "Development", icon: <FlaskIcon weight="fill" size={18} /> },
        ],
    },
]

const Nav = ({ onNavigate }: { onNavigate?: () => void }) => {
    const { animations, setAnimations } = useUiPrefs()
    return (
    <div className="flex w-full flex-col justify-between">
    <SideNav groups={groups} onNavigate={onNavigate} />
    <div className="m-3 flex items-center justify-between gap-3 rounded-lg bg-text/[0.04] px-3.5 py-3">
        <span className="text-sm text-text/75">Animations</span>
        <Switch checked={animations} onChange={setAnimations} aria-label="Animations" />
    </div>
    </div>
    )
}

/**
 * Shell for the platform console. Only super admins get in; the API
 * enforces the same rule on every /platform route.
 */
const SuperLayout = ({ children }: { children: ReactNode }) => {
    const { token, user, logout } = useAuthStore()
    const navigate = useNavigate()
    const [menu, setMenu] = useState(false)
    const [sheet, setSheet] = useState(false)
    const [confirmLogout, setConfirmLogout] = useState(false)

    if (!token) return <Navigate to="/auth/login" replace />
    if (user?.role !== SUPER_ADMIN) return <Navigate to="/admin" replace />

    return (
        <div className="w-full h-dvh flex overflow-hidden pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
            {/* one continuous sidebar column with the logo on top (md+) */}
            <aside className="hidden md:flex md:w-56 md:min-w-max shrink-0 flex-col bg-pale/60">
                <div className="h-[4.5rem] md:h-[9vh] md:min-h-16 flex items-center px-5 shrink-0">
                    <Logo size={22} />
                </div>
                <div className="flex flex-1 min-h-0 overflow-auto">
                    <Nav />
                </div>
            </aside>

            <div className="flex flex-1 min-w-0 flex-col overflow-hidden">
                <header className="h-[4.5rem] md:h-[9vh] md:min-h-16 flex w-full shrink-0 items-center">
                    <div className="md:hidden h-full flex items-center gap-1.5 pl-3 pr-1 shrink-0">
                        <button className="-ml-2 h-11 w-11 flex items-center justify-center rounded-lg text-text/70 active:bg-text/[0.06]" onClick={() => setMenu(true)} aria-label="Open menu">
                            <ListIcon size={22} weight="bold" />
                        </button>
                        <Logo size={22} />
                    </div>
                    <div className="flex flex-1 items-center justify-between pl-2 pr-3 sm:px-4 gap-2 sm:gap-3 min-w-0">
                        <span className="hidden sm:inline rounded-lg bg-primary/10 px-3 py-1 text-xs font-medium text-primary whitespace-nowrap">
                            Platform console
                        </span>
                        <div className="ml-auto flex items-center gap-2.5 sm:gap-3 min-w-0">
                            {/* The account's name and avatar, not its raw email (which read as
                                a fixed admin address in the header). */}
                            <Link to="/super/profile" className="hidden sm:flex items-center gap-2 min-w-0 hover:opacity-80" title={`Your profile (${user?.email})`}>
                                <Avatar />
                                <span className="text-sm font-medium truncate">{user?.name || "Account"}</span>
                            </Link>
                            {/* Phones: theme and sign-out live in the account sheet. */}
                            <span className="hidden sm:contents"><ThemeToggle /></span>
                            <NotificationBell />
                            <button onClick={() => setConfirmLogout(true)} aria-label="Log out" className="hidden sm:flex h-9 w-9 items-center justify-center rounded-lg bg-pale text-text/70 transition hover:bg-text/10 hover:text-text">
                                <PowerIcon size={18} />
                            </button>
                            <button type="button" onClick={() => setSheet(true)} aria-label="Account" className="sm:hidden h-11 w-11 flex items-center justify-center rounded-full active:opacity-80">
                                <Avatar />
                            </button>
                            <AccountSheet open={sheet} onClose={() => setSheet(false)} onSignOut={() => setConfirmLogout(true)} links={[{ to: "/super/profile", label: "Profile", icon: <UserIcon size={18} /> }]} />
                        </div>
                    </div>
                </header>

                <div className="md:hidden">
                    <Modal open={menu} onClose={() => setMenu(false)} position="left" className="!min-w-[80%] !max-w-[80%]">
                        <Nav onNavigate={() => setMenu(false)} />
                    </Modal>
                </div>
                <main className="flex-1 min-w-0 overflow-auto px-3 sm:px-4 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]"><PageTransition>{children}</PageTransition></main>
            </div>

            <Modal
                open={confirmLogout}
                onClose={() => setConfirmLogout(false)}
                actions={
                    <>
                        <button onClick={() => setConfirmLogout(false)} className="bg-pale px-4 h-10 rounded-lg">Cancel</button>
                        <button
                            onClick={() => { logout(); navigate("/auth/login") }}
                            className="bg-primary text-paper px-4 h-10 rounded-lg"
                        >
                            Log out
                        </button>
                    </>
                }
            >
                <p>Log out of the platform console?</p>
            </Modal>
        </div>
    )
}

export default SuperLayout
