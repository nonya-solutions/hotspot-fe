import { ReactNode, useState } from "react"
import { NavLink, useNavigate } from "react-router"
import { ChartLineUpIcon, ListIcon, PowerIcon, StorefrontIcon, UserCircleIcon } from "@phosphor-icons/react"
import { useQuery } from "@tanstack/react-query"
import Logo from "./Logo"
import NotificationBell from "./NotificationBell"
import ThemeToggle from "./ThemeToggle"
import AccountSheet from "./AccountSheet"
import Avatar from "./Avatar"
import Modal from "./Modal"
import PageTransition from "./PageTransition"
import { useAuthStore } from "../store/auth"
import { agentApi, agentKeys } from "../api/agent"

const LINKS = [
    { to: "/agent", label: "My sales", icon: <ChartLineUpIcon weight="fill" size={18} />, end: true },
    { to: "/agent/account", label: "Account", icon: <UserCircleIcon weight="fill" size={18} />, end: false },
]

const Nav = ({ onNavigate }: { onNavigate?: () => void }) => (
    <nav className="p-3 w-full flex flex-col gap-1">
        {LINKS.map(l => (
            <NavLink
                key={l.to}
                to={l.to}
                end={l.end}
                onClick={onNavigate}
                className={({ isActive }) =>
                    `flex items-center gap-3 h-11 px-3.5 rounded-lg text-sm transition-colors ${isActive ? "bg-primary/10 text-primary font-medium" : "text-text/75 hover:bg-text/[0.05] hover:text-text"}`
                }
            >
                {l.icon}
                {l.label}
            </NavLink>
        ))}
    </nav>
)

/**
 * Agent portal shell: the same layout as the owner's dashboard - a
 * sidebar on wide screens, a header with a menu button on phones - so the
 * two feel like one product.
 */
const AgentLayout = ({ children }: { children: ReactNode }) => {
    const navigate = useNavigate()
    const logout = useAuthStore(s => s.logout)
    const me = useQuery({ queryKey: agentKeys.me, queryFn: agentApi.me, staleTime: 5 * 60_000 })

    const [menu, setMenu] = useState(false)
    const [sheet, setSheet] = useState(false)
    const [confirmLogout, setConfirmLogout] = useState(false)

    const signOut = () => {
        logout()
        navigate("/auth/login", { replace: true })
    }

    return (
        <div className="w-full h-dvh flex overflow-hidden pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
            {/* sidebar with the logo on top (md+) */}
            <aside className="hidden md:flex md:w-56 md:min-w-max shrink-0 flex-col bg-pale/60">
                <div className="h-[4.5rem] md:h-[9vh] md:min-h-16 flex items-center px-5 shrink-0">
                    <Logo size={22} />
                </div>
                <div className="flex-1 min-h-0 overflow-auto">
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
                    <div className="flex flex-1 items-center justify-between pl-2 pr-3 sm:px-4 gap-3 min-w-0">
                        <span className="flex min-w-0 items-center gap-2 rounded-lg bg-primary/10 px-3 h-11 sm:h-9 text-sm font-medium text-primary">
                            <StorefrontIcon size={16} weight="fill" className="shrink-0" />
                            <span className="truncate">{me.data?.business || "Agent portal"}</span>
                        </span>
                        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
                            <span className="hidden lg:block text-sm text-text/60 truncate max-w-48">{me.data?.name}</span>
                            {/* Phones: theme and sign-out live in the account sheet. */}
                            <span className="hidden sm:contents"><ThemeToggle /></span>
                            <NotificationBell />
                            <button type="button" onClick={() => setSheet(true)} aria-label="Account" className="sm:hidden h-11 w-11 flex items-center justify-center rounded-full active:opacity-80">
                                <Avatar />
                            </button>
                            <button type="button" onClick={() => navigate("/agent/account")} aria-label="Account" className="hidden sm:block rounded-full transition hover:opacity-80">
                                <Avatar />
                            </button>
                            <button type="button" onClick={() => setConfirmLogout(true)} aria-label="Log out" className="hidden sm:flex h-9 w-9 items-center justify-center rounded-lg bg-pale text-text/70 transition hover:bg-text/10 hover:text-text">
                                <PowerIcon size={18} />
                            </button>
                        </div>
                    </div>
                </header>

                <div className="md:hidden">
                    <Modal open={menu} onClose={() => setMenu(false)} position="left" className="!min-w-[80%] !max-w-[80%]">
                        <Nav onNavigate={() => setMenu(false)} />
                    </Modal>
                </div>

                <main className="flex-1 min-w-0 overflow-auto px-3 sm:px-4 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
                    <PageTransition>{children}</PageTransition>
                </main>
            </div>

            <AccountSheet
                open={sheet}
                onClose={() => setSheet(false)}
                onSignOut={() => setConfirmLogout(true)}
                links={[{ to: "/agent/account", label: "Account", icon: <UserCircleIcon size={18} /> }]}
            />

            <Modal
                open={confirmLogout}
                onClose={() => setConfirmLogout(false)}
                actions={
                    <>
                        <button onClick={() => setConfirmLogout(false)} className="bg-pale px-4 h-10 rounded-lg">Cancel</button>
                        <button onClick={signOut} className="bg-primary text-paper px-4 h-10 rounded-lg">Log out</button>
                    </>
                }
            >
                <p>Log out of the agent portal?</p>
            </Modal>
        </div>
    )
}

export default AgentLayout
