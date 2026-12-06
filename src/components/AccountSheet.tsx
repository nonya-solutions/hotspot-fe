import { ReactNode } from "react"
import { useNavigate } from "react-router"
import { CaretRightIcon, MoonIcon, SignOutIcon, SunIcon } from "@phosphor-icons/react"
import Modal from "./Modal"
import Avatar from "./Avatar"
import { useAuthStore } from "../store/auth"
import { Theme, useTheme } from "../utils/theme"

export interface SheetLink {
    to: string
    label: string
    icon: ReactNode
}

/**
 * Phone header overflow: the signed-in account, theme and sign-out in a
 * bottom sheet, so the header itself only needs menu, router and bell.
 */
const AccountSheet = ({ open, onClose, links, onSignOut }: {
    open: boolean
    onClose: () => void
    links: SheetLink[]
    onSignOut: () => void
}) => {
    const user = useAuthStore(s => s.user)
    const { theme, setTheme } = useTheme()
    const navigate = useNavigate()

    const go = (to: string) => {
        onClose()
        navigate(to)
    }

    return (
        <Modal open={open} onClose={onClose} position="bottom">
            <div className="flex flex-col gap-4 pb-1">
                <div className="flex items-center gap-3 px-1">
                    <Avatar />
                    <div className="min-w-0">
                        <p className="font-semibold truncate">{user?.name || "Account"}</p>
                        <p className="text-sm text-text/50 truncate">{user?.email}</p>
                    </div>
                </div>

                <div className="flex items-center justify-between gap-3 rounded-xl bg-pale px-4 py-3">
                    <span className="text-sm font-medium">Theme</span>
                    <div role="radiogroup" aria-label="Theme" className="flex rounded-lg bg-text/[0.06] p-1">
                        {([["light", "Light", <SunIcon key="s" size={16} />], ["dark", "Dark", <MoonIcon key="m" size={16} />]] as [Theme, string, ReactNode][]).map(([v, l, icon]) => (
                            <button
                                key={v}
                                type="button"
                                role="radio"
                                aria-checked={theme === v}
                                onClick={() => setTheme(v)}
                                className={`flex items-center gap-1.5 h-9 px-3 rounded-md text-sm transition-colors ${theme === v ? "bg-paper text-text shadow-sm" : "text-text/60"}`}
                            >
                                {icon}{l}
                            </button>
                        ))}
                    </div>
                </div>

                {links.length > 0 && (
                    <div className="flex flex-col rounded-xl bg-pale overflow-hidden divide-y divide-text/[0.06]">
                        {links.map(l => (
                            <button key={l.to} type="button" onClick={() => go(l.to)} className="flex items-center gap-3 h-14 px-4 text-left active:bg-text/[0.06]">
                                <span className="text-text/60">{l.icon}</span>
                                <span className="flex-1 text-sm font-medium">{l.label}</span>
                                <CaretRightIcon size={14} className="text-text/30" />
                            </button>
                        ))}
                    </div>
                )}

                <button
                    type="button"
                    onClick={() => { onClose(); onSignOut() }}
                    className="flex items-center justify-center gap-2 h-12 rounded-xl bg-danger/10 text-danger font-medium active:bg-danger/15"
                >
                    <SignOutIcon size={18} /> Sign out
                </button>
            </div>
        </Modal>
    )
}

export default AccountSheet
