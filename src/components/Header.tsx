import { GearIcon, ListIcon, PowerIcon, UserIcon } from "@phosphor-icons/react"
import RouterSwitcher from "./RouterSwitcher"
import Avatar from "./Avatar"
import { useState } from "react"
import Modal from "./Modal"
import { useAuthStore } from "../store/auth"
import { useNavigate } from "react-router"
import Logo from "./Logo"
import NotificationBell from "./NotificationBell"
import ThemeToggle from "./ThemeToggle"
import AccountSheet from "./AccountSheet"

interface HeaderProps {
    onMenuClick?: () => void
}

const Header = ({ onMenuClick }: HeaderProps) => {
    const [open, setOpen] = useState(false)
    const [sheet, setSheet] = useState(false)
    const { logout } = useAuthStore()
    const navigate = useNavigate()

    const handler = () => {
        logout()
        setOpen(false)
        navigate("/auth/login")
    }

    return (
        <div className="flex items-center pr-3 sm:pr-4 flex-1 justify-between min-w-0">
            <div className="md:hidden h-full items-center flex pl-3 pr-1 sm:px-4 gap-2.5 sm:gap-3 shrink-0">
                {/* hamburger — mobile only */}
                <button className="md:hidden text-text/70" onClick={onMenuClick} aria-label="Open menu">
                    <ListIcon size={22} weight="bold" />
                </button>
                {/* <h3 className="text-lg font-bold">NonyFI</h3> */}
                <Logo size={22} />
            </div>

            <div className="flex flex-1 min-w-0 pl-2 sm:pl-4 items-center justify-between gap-2">
                <RouterSwitcher />

                <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                    {/* Phones: theme, profile and sign-out live in the account sheet. */}
                    <span className="hidden sm:contents"><ThemeToggle /></span>
                    <NotificationBell />
                    <button onClick={() => setSheet(true)} aria-label="Account" className="sm:hidden rounded-full transition active:opacity-80">
                        <Avatar />
                    </button>
                    <button onClick={() => navigate("/admin/profile")} aria-label="Profile" className="hidden sm:block rounded-full transition hover:opacity-80">
                        <Avatar />
                    </button>
                    <button onClick={() => setOpen(true)} aria-label="Log out" className="hidden sm:flex h-9 w-9 items-center justify-center rounded-lg bg-pale text-text/70 transition hover:bg-text/10 hover:text-text">
                        <PowerIcon size={18} />
                    </button>
                </div>
            </div>

            <AccountSheet
                open={sheet}
                onClose={() => setSheet(false)}
                onSignOut={() => setOpen(true)}
                links={[
                    { to: "/admin/profile", label: "Profile", icon: <UserIcon size={18} /> },
                    { to: "/admin/settings", label: "Settings", icon: <GearIcon size={18} /> },
                ]}
            />

            <Modal
                actions={
                    <>
                        <button onClick={() => setOpen(false)} className="bg-pale px-4 py-1 rounded-lg">cancel</button>
                        <button onClick={handler} className="bg-primary text-paper px-4 py-1 rounded-lg">continue</button>
                    </>
                }
                open={open}
                onClose={() => setOpen(false)}
            >
                <p>Are you sure you want to logout?</p>
            </Modal>
        </div>
    )
}

export default Header
