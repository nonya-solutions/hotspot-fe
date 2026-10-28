import { ListIcon, PowerIcon, WifiHighIcon } from "@phosphor-icons/react"
import Avatar from "./Avatar"
import { useState } from "react"
import Modal from "./Modal"
import { useAuthStore } from "../store/auth"
import { useNavigate } from "react-router"
import Logo from "./Logo"

interface HeaderProps {
    onMenuClick?: () => void
}

const Header = ({ onMenuClick }: HeaderProps) => {
    const [open, setOpen] = useState(false)
    const { logout } = useAuthStore()
    const navigate = useNavigate()

    const handler = () => {
        logout()
        setOpen(false)
        navigate("/auth/login")
    }

    return (
        <div className="flex items-center pr-4 flex-1 justify-between min-w-0">
            <div className="md:w-[20%] border-r border-text/10 h-full items-center flex px-4 gap-3 shrink-0">
                {/* hamburger — mobile only */}
                <button className="md:hidden text-text/70" onClick={onMenuClick} aria-label="Open menu">
                    <ListIcon size={22} weight="bold" />
                </button>
                {/* <h3 className="text-lg font-bold">NonyFI</h3> */}
                <Logo />
            </div>

            <div className="flex flex-1 min-w-0 pl-3 sm:pl-4 items-center justify-between gap-2">
                <div className="font-semibold text-xs sm:text-sm items-center gap-2 flex text-primary bg-pale px-3 py-1.5 rounded truncate">
                    <WifiHighIcon size={16} className="shrink-0" />
                    <span className="truncate">FOG 7 5G</span>
                </div>

                <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                    <button onClick={() => navigate("/admin/profile")}>
                        <Avatar />
                    </button>
                    <button onClick={() => setOpen(true)}>
                        <PowerIcon size={22} />
                    </button>
                </div>
            </div>

            <Modal
                actions={
                    <>
                        <button onClick={() => setOpen(false)} className="bg-pale px-4 py-1 rounded">cancel</button>
                        <button onClick={handler} className="bg-primary text-paper px-4 py-1 rounded">continue</button>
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
