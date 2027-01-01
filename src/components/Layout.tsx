import { ReactNode } from "react"
import { Navigate, useLocation } from "react-router"
import { useAuthStore } from "../store/auth"
import { lazyPage } from "../utils/lazyPage"
import PageBoundary from "./PageBoundary"

export interface Props {
    children: ReactNode
}

export const AdminShell = lazyPage(() => import("./AdminShell"))

/** Until a section has downloaded: the page colour, not a flash of another page. */
const Blank = <div role="status" aria-label="Loading" className="min-h-dvh bg-paper" />

const Layout = ({ children }: Props) => {
    const token = useAuthStore(s => s.token)
    const { pathname } = useLocation()
    const section = pathname.split("/")[1]
    const admin = pathname.includes("admin")

    if (admin && !token) return <Navigate to="/" />
    return (
        <PageBoundary key={section} fallback={Blank}>
            {admin ? <AdminShell>{children}</AdminShell> : children}
        </PageBoundary>
    )
}

export default Layout
