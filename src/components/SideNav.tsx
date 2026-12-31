import type { ReactNode } from "react"
import { NavLink } from "react-router"

export interface NavItem {
    to: string
    label: string
    icon: ReactNode
    /** Active only on exactly this address (section home pages). */
    end?: boolean
}

export interface NavGroup {
    /** No title: the links stand on their own, e.g. the home page. */
    title?: string
    items: NavItem[]
}

/** The sidebar's links, in titled groups. Shared by all three portals. */
const SideNav = ({ groups, onNavigate }: { groups: NavGroup[]; onNavigate?: () => void }) => (
    <nav className="p-3 w-full flex flex-col gap-5">
        {groups.map((g, i) => (
            <div key={g.title ?? i} role="group" aria-label={g.title} className="flex flex-col gap-0.5">
                {g.title && <p className="px-3.5 pb-1 text-xs font-medium text-text/40">{g.title}</p>}
                {g.items.map(l => (
                    <NavLink
                        key={l.to}
                        to={l.to}
                        end={l.end}
                        onClick={onNavigate}
                        className={({ isActive }) =>
                            `flex items-center gap-3 h-11 md:h-10 px-3.5 rounded-lg text-sm transition-colors ${isActive ? "bg-primary/10 text-primary font-medium" : "text-text/75 hover:bg-text/[0.05] hover:text-text"}`
                        }
                    >
                        <span className="shrink-0">{l.icon}</span>
                        {l.label}
                    </NavLink>
                ))}
            </div>
        ))}
    </nav>
)

export default SideNav
