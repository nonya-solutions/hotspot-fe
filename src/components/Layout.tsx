import { ReactNode, useState } from "react"
import Header from "./Header"
import Sidebar from "./Sidebar"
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
        <div className="w-full h-dvh flex flex-col overflow-hidden">
            {/* header */}
            <div className="h-[8vh] min-h-12 border-b border-text/10 flex w-full shrink-0">
                <Header onMenuClick={() => setSidebarOpen(o => !o)} />
            </div>

            <div className="flex flex-1 min-h-0 w-full overflow-hidden">
                {/* sidebar — hidden on mobile, visible md+ */}
                <div className="hidden md:flex md:w-[20%] max-h-full border-r border-text/10 overflow-auto shrink-0">
                    <Sidebar />
                </div>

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

                <main key={activeRouterId ?? "none"} className="flex-1 min-w-0 max-h-full overflow-auto px-3 sm:px-4 pt-4 pb-6">
                    {children}
                </main>
            </div>
        </div>
    ) : <Navigate to="/" />
}

export default Layout
