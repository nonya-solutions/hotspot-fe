import { ReactNode, useState } from "react"
import Header from "./Header"
import Sidebar from "./Sidebar"
import Logo from "./Logo"
import PageTransition from "./PageTransition"
import Modal from "./Modal"
import { Navigate, useLocation } from "react-router"
import { useAuthStore } from "../store/auth"
import { useRouterStore } from "../store/router"

export interface Props {
    children: ReactNode
}

const Layout = ({ children }: Props) => {
    const { token } = useAuthStore()
    const { pathname } = useLocation()
    const [sidebarOpen, setSidebarOpen] = useState(false)
    // Re-mount every page when the active router changes so pages that
    // fetch in effects (not only react-query) reload for the new router.
    const activeRouterId = useRouterStore(s => s.activeRouterId)

    const isAllowed = Boolean(token) && pathname?.includes("admin")

    if (!pathname?.includes("admin")) return children

    return isAllowed ? (
        <div className="w-full h-dvh flex overflow-hidden pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
            {/* sidebar — one continuous column with the logo on top (md+) */}
            <aside className="hidden md:flex md:w-56 md:min-w-max shrink-0 flex-col bg-pale/60">
                <div className="h-[4.5rem] md:h-[9vh] md:min-h-16 flex items-center px-5 shrink-0">
                    <Logo size={22} />
                </div>
                <div className="flex-1 min-h-0 overflow-auto">
                    <Sidebar />
                </div>
            </aside>

            <div className="flex flex-1 min-w-0 flex-col overflow-hidden">
            {/* header */}
            <div className="h-[4.5rem] md:h-[9vh] md:min-h-16 flex w-full shrink-0">
                <Header onMenuClick={() => setSidebarOpen(o => !o)} />
            </div>

            <div className="flex flex-1 min-h-0 w-full overflow-hidden">

                {/* mobile sidebar — slides in from left using Modal */}
                <div className="md:hidden">
                    <Modal
                        open={sidebarOpen}
                        onClose={() => setSidebarOpen(false)}
                        position="left"
                        className="!min-w-[80%] !max-w-[80%]"
                    >
                        <Sidebar onNavigate={() => setSidebarOpen(false)} />
                    </Modal>
                </div>

                <main key={activeRouterId ?? "none"} className="flex-1 min-w-0 max-h-full overflow-auto px-3 sm:px-4 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
                    <PageTransition>{children}</PageTransition>
                </main>
            </div>
            </div>
        </div>
    ) : <Navigate to="/" />
}

export default Layout
