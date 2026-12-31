import { ReactNode, useState } from "react"
import { ArrowLeftIcon, EyeIcon, EyeSlashIcon } from "@phosphor-icons/react"
import Logo from "./Logo"
import { Link } from "react-router"
import { masked, noFill } from "../utils/noFill"

/**
 * Shared shell for login and sign-up: a full-bleed photo on the left
 * (desktop only, no text on it) and everything else on the right.
 */
export const AuthLayout = ({
    title,
    subtitle,
    image,
    children,
}: {
    title: string
    subtitle: string
    /** Photo for the left-hand panel (served from /public). */
    image: string
    children: ReactNode
}) => (
    <div className="min-h-dvh w-full flex bg-paper">
        {/* Photo: edge to edge, full height, nothing on top */}
        <aside
            aria-hidden
            className="relative hidden lg:block w-1/2 shrink-0 bg-[#07080b] bg-cover bg-center"
            style={{ backgroundImage: `url(${image})` }}
        >
            {/* overlay: one even, flat dark layer (no gradient) */}
            <div className="absolute inset-0 bg-[#07080b]/20" />
        </aside>

        {/* Form */}
        <main className="flex flex-1 items-center justify-center px-5 py-10 sm:px-8">
            <div className="w-full max-w-md flex flex-col gap-7">
                <div className="flex flex-col gap-5">
                    <div className="flex items-center justify-between gap-4">
                        <Link to="/" aria-label="NonyFi home" className="rounded-lg transition hover:opacity-80">
                            <Logo size={28} />
                        </Link>
                        <Link to="/" className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm text-text/60 transition hover:bg-text/[0.05] hover:text-text">
                            <ArrowLeftIcon size={14} weight="bold" /> Back to home
                        </Link>
                    </div>
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
                        <p className="mt-1 text-sm text-text/50">{subtitle}</p>
                    </div>
                </div>
                {children}
                <p className="text-center text-xs text-text/40">
                    <Link to="/terms" className="hover:text-text">Terms</Link>
                    <span className="mx-2">·</span>
                    <Link to="/privacy" className="hover:text-text">Privacy</Link>
                </p>
            </div>
        </main>
    </div>
)

export const OrDivider = ({ label = "or" }: { label?: string }) => (
    <div className="flex w-full items-center gap-3 text-xs uppercase tracking-wider text-text/35">
        <div className="h-px flex-1 bg-text/10" />
        {label}
        <div className="h-px flex-1 bg-text/10" />
    </div>
)

interface AuthFieldProps {
    label: string
    icon: ReactNode
    type?: "text" | "email" | "password"
    value: string
    onChange: (v: string) => void
    placeholder?: string
    autoComplete?: string
    trailing?: ReactNode
    autoFocus?: boolean
    /** Never let the browser fill this in; it must be typed. */
    typed?: boolean
}

/** Labelled input with a leading icon; passwords get a show/hide toggle. */
export const AuthField = ({ label, icon, type = "text", value, onChange, placeholder, autoComplete, trailing, autoFocus, typed }: AuthFieldProps) => {
    const [show, setShow] = useState(false)
    const isPassword = type === "password"
    return (
        <label className="flex flex-col gap-1.5">
            <span className="flex items-center justify-between text-sm font-medium text-text/75">
                {label}
                {trailing}
            </span>
            <span className="flex h-12 items-center gap-3 rounded-lg bg-field px-4 transition-colors focus-within:ring-2 focus-within:ring-primary/40">
                <span className="shrink-0 text-text/40">{icon}</span>
                <input
                    type={isPassword && !show ? "password" : isPassword ? "text" : type}
                    value={value}
                    onChange={e => onChange(e.target.value)}
                    placeholder={placeholder}
                    autoComplete={autoComplete}
                    autoFocus={autoFocus}
                    {...(typed ? noFill : {})}
                    className={`h-full w-full min-w-0 bg-transparent outline-none placeholder:text-text/45 ${typed && isPassword && !show ? masked : ""}`}
                />
                {isPassword && (
                    <button
                        type="button"
                        onClick={() => setShow(s => !s)}
                        aria-label={show ? "Hide password" : "Show password"}
                        className="shrink-0 text-text/40 hover:text-text"
                    >
                        {show ? <EyeSlashIcon size={18} /> : <EyeIcon size={18} />}
                    </button>
                )}
            </span>
        </label>
    )
}
