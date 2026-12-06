import { ReactNode, useState } from "react"
import { NavLink, useNavigate } from "react-router"
import { ReceiptIcon, SignOutIcon, StorefrontIcon, UserCircleIcon } from "@phosphor-icons/react"
import { useQuery } from "@tanstack/react-query"
import Logo from "./Logo"
import NotificationBell from "./NotificationBell"
import ThemeToggle from "./ThemeToggle"
import AccountSheet from "./AccountSheet"
import Avatar from "./Avatar"
import { useAuthStore } from "../store/auth"
import { agentApi, agentKeys } from "../api/agent"

const TABS = [
    { to: "/agent", label: "Sell", icon: StorefrontIcon, end: true },
    { to: "/agent/sales", label: "My sales", icon: ReceiptIcon, end: false },
    { to: "/agent/account", label: "Account", icon: UserCircleIcon, end: false },
]

/**
 * Agent portal shell: a slim header (business, bell, sign out) and tabs -
 * along the top on wide screens, as a bottom bar on phones, since agents
 * mostly sell from a phone at the counter.
 */
const AgentLayout = ({ children }: { children: ReactNode }) => {
    const navigate = useNavigate()
    const logout = useAuthStore(s => s.logout)
    const me = useQuery({ queryKey: agentKeys.me, queryFn: agentApi.me, staleTime: 5 * 60_000 })

    const [sheet, setSheet] = useState(false)
    const signOut = () => {
        logout()
        navigate("/auth/login", { replace: true })
    }

    const tab = (t: (typeof TABS)[number], mobile: boolean) => (
        <NavLink
            key={t.to}
            to={t.to}
            end={t.end}
            className={({ isActive }) =>
                mobile
                    ? `flex-1 flex flex-col items-center gap-1 py-2 text-[11px] ${isActive ? "text-primary" : "text-text/50"}`
                    : `flex items-center gap-2 h-10 px-4 rounded-lg text-sm ${isActive ? "bg-primary/10 text-primary font-medium" : "text-text/60 hover:bg-text/[0.04]"}`
            }
        >
            <t.icon size={mobile ? 22 : 18} />
            {t.label}
        </NavLink>
    )

    return (
        <div className="min-h-dvh bg-pale text-text">
            <header className="sticky top-0 z-30 bg-paper border-b border-text/5">
                <div className="max-w-5xl mx-auto h-16 px-4 flex items-center gap-4">
                    <Logo size={22} />
                    <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold truncate">{me.data?.business || "Agent portal"}</p>
                        <p className="text-xs text-text/45 truncate">{me.data?.name ? `Signed in as ${me.data.name}` : "Agent"}</p>
                    </div>
                    <nav className="hidden md:flex items-center gap-1">{TABS.map(t => tab(t, false))}</nav>
                    {/* Phones: theme and sign-out live in the account sheet. */}
                    <span className="hidden sm:contents"><ThemeToggle /></span>
                    <NotificationBell />
                    <button type="button" onClick={signOut} className="hidden sm:flex h-10 w-10 items-center justify-center rounded-lg text-text/60 hover:bg-text/[0.05]" aria-label="Sign out">
                        <SignOutIcon size={20} />
                    </button>
                    <button type="button" onClick={() => setSheet(true)} aria-label="Account" className="sm:hidden rounded-full active:opacity-80">
                        <Avatar />
                    </button>
                </div>
            </header>

            <main className="max-w-5xl mx-auto px-4 py-6 pb-28 md:pb-10">{children}</main>

            <AccountSheet
                open={sheet}
                onClose={() => setSheet(false)}
                onSignOut={signOut}
                links={[{ to: "/agent/account", label: "Account", icon: <UserCircleIcon size={18} /> }]}
            />

            <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-paper border-t border-text/5 flex pb-[env(safe-area-inset-bottom)]">
                {TABS.map(t => tab(t, true))}
            </nav>
        </div>
    )
}

export default AgentLayout
