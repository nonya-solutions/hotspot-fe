import { UserIcon } from "@phosphor-icons/react"
import { useAuthStore } from "../store/auth"

export interface Props {
    src?: string
    /** Defaults to the signed-in user's name. */
    name?: string
    variant?: "sm" | "lg"
}

const initialsOf = (name?: string) =>
    (name ?? "")
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map(w => w[0]!.toUpperCase())
        .join("")

/** Round avatar: the photo if given, else initials, else a person icon. */
const Avatar = ({ src, name, variant = "sm" }: Props) => {
    const userName = useAuthStore(s => s.user?.name)
    const initials = initialsOf(name ?? userName)
    const size = variant === "sm" ? "h-9 w-9 text-xs" : "h-20 w-20 sm:h-24 sm:w-24 text-2xl sm:text-3xl"

    if (src) return <img src={src} alt="" className={`${size} rounded-full object-cover`} />

    return (
        <div className={`${size} rounded-full bg-primary/15 text-primary font-semibold flex items-center justify-center shrink-0 select-none`}>
            {initials || <UserIcon size={variant === "sm" ? 16 : 30} weight="fill" className="text-primary/60" />}
        </div>
    )
}

export default Avatar
