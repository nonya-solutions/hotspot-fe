import { useState } from "react"
import { UserIcon } from "@phosphor-icons/react"
import { useAuthStore } from "../store/auth"
import { photoUrl } from "../utils/photo"

export interface Props {
    /** Defaults to the signed-in user's photo, unless a name is given. */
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
    const userPhoto = useAuthStore(s => s.user?.photo)
    const photo = src ?? (name === undefined ? photoUrl(userPhoto) : undefined)
    // A photo that doesn't load falls back to the initials.
    const [broken, setBroken] = useState("")
    const initials = initialsOf(name ?? userName)
    const size = variant === "sm" ? "h-9 w-9 text-xs" : "h-20 w-20 sm:h-24 sm:w-24 text-2xl sm:text-3xl"

    if (photo && photo !== broken) return <img src={photo} alt="" loading="lazy" onError={() => setBroken(photo)} className={`${size} shrink-0 rounded-full object-cover`} />

    return (
        <div className={`${size} rounded-full bg-primary/15 text-primary font-semibold flex items-center justify-center shrink-0 select-none`}>
            {initials || <UserIcon size={variant === "sm" ? 16 : 30} weight="fill" className="text-primary/60" />}
        </div>
    )
}

export default Avatar
