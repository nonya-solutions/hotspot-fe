import { UserIcon } from "@phosphor-icons/react"

export interface Props {
    src?: string
    variant?: "sm" | "lg"
}

// @ts-expect-error
const Avatar = ({ src, variant = "sm" }: Props) => {
    return (
        <div className={`${variant == "sm" ? "h-12 w-12" : "h-24 w-24"} rounded-full dark:border border-text/10 bg-pale flex items-center justify-center`}>
            <UserIcon size={variant == "sm" ? 18 : 30} weight="fill" className="text-text/30" />
        </div>
    )
}

export default Avatar