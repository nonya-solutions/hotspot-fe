import { UserIcon } from "@phosphor-icons/react"

export interface Props {
    src?: string
    variant?: "sm" | "lg"
}

// @ts-expect-error
const Avatar = ({ src, variant = "sm" }: Props) => {
    return (
        <div className={`${variant == "sm" ? "h-9 w-9" : "h-24 w-24"} rounded-full bg-pale flex items-center justify-center`}>
            <UserIcon size={variant == "sm" ? 16 : 30} weight="fill" className="text-text/30" />
        </div>
    )
}

export default Avatar