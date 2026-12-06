import { ReactNode, useState } from "react"
import { useNavigate } from "react-router"
import {
    CalendarBlankIcon,
    DevicesIcon,
    EnvelopeSimpleIcon,
    IdentificationBadgeIcon,
    LockKeyIcon,
    MonitorIcon,
    MoonIcon,
    PhoneIcon,
    ShieldCheckIcon,
    SignOutIcon,
    SunIcon,
    UserIcon,
} from "@phosphor-icons/react"
import Avatar from "../../components/Avatar"
import ChangePasswordForm from "../../components/ChangePasswordForm"
import Modal from "../../components/Modal"
import Switch from "../../components/Switch"
import { Post } from "../../api/index"
import { useAuthStore } from "../../store/auth"
import { useUiPrefs } from "../../store/ui"
import { Theme, useTheme } from "../../utils/theme"
import { notifySuccess } from "../../utils/notify"

const roleLabel = (role?: string) =>
    role ? role.replace(/[_-]+/g, " ").replace(/\b\w/g, c => c.toUpperCase()) : "Member"

const memberSince = (iso?: string) => {
    if (!iso) return ""
    const d = new Date(iso)
    return isNaN(d.getTime()) ? "" : d.toLocaleDateString(undefined, { month: "long", year: "numeric" })
}

const Card = ({ icon, title, subtitle, children }: { icon: ReactNode; title: string; subtitle?: string; children: ReactNode }) => (
    <section className="rounded-xl bg-pale p-4 sm:p-6 flex flex-col gap-5">
        <header className="flex items-start gap-3">
            <span className="h-9 w-9 shrink-0 rounded-lg bg-primary/10 text-primary flex items-center justify-center">{icon}</span>
            <div className="min-w-0">
                <h3 className="font-semibold leading-tight">{title}</h3>
                {subtitle && <p className="text-sm text-text/50 mt-0.5">{subtitle}</p>}
            </div>
        </header>
        {children}
    </section>
)

const DetailRow = ({ icon, label, value, mono }: { icon: ReactNode; label: string; value?: string; mono?: boolean }) => (
    <div className="flex items-center gap-3 py-3">
        <span className="text-text/40 shrink-0">{icon}</span>
        <span className="text-sm text-text/50 w-28 shrink-0">{label}</span>
        <span className={`text-sm min-w-0 flex-1 text-right sm:text-left break-words ${value ? "" : "text-text/30"} ${mono ? "font-mono" : ""}`}>
            {value || "Not set"}
        </span>
    </div>
)

const themeOptions: { value: Theme; label: string; icon: ReactNode }[] = [
    { value: "light", label: "Light", icon: <SunIcon size={16} /> },
    { value: "dark", label: "Dark", icon: <MoonIcon size={16} /> },
]

const Profile = () => {
    const { user, logout } = useAuthStore()
    const navigate = useNavigate()
    const { theme, setTheme } = useTheme()
    const { animations, setAnimations } = useUiPrefs()
    const [confirmAll, setConfirmAll] = useState(false)
    const [busy, setBusy] = useState(false)

    const since = memberSince(user?.CreatedAt)

    const signOut = () => {
        logout()
        navigate("/auth/login")
    }

    const signOutEverywhere = async () => {
        setBusy(true)
        try {
            const res = await Post<null, Record<string, never>>("auth/logout-all", {})
            if (res.status >= 400) return
            notifySuccess("Signed out on every device")
            signOut()
        } catch {
            /* shown by the API client */
        } finally {
            setBusy(false)
            setConfirmAll(false)
        }
    }

    return (
        <div className="flex flex-col gap-5 sm:gap-6 w-full max-w-5xl pb-10">
            {/* Identity */}
            <section className="relative overflow-hidden rounded-2xl bg-pale">
                <div aria-hidden className="absolute inset-x-0 top-0 h-24 sm:h-28 bg-gradient-to-br from-primary/25 via-primary/10 to-transparent" />
                <div className="relative px-4 sm:px-8 pt-12 sm:pt-14 pb-6 flex flex-col sm:flex-row sm:items-end gap-4 sm:gap-6">
                    <div className="rounded-full ring-4 ring-pale w-fit">
                        <Avatar variant="lg" />
                    </div>
                    <div className="min-w-0 flex-1">
                        <h2 className="text-xl sm:text-2xl font-bold break-words">{user?.name || "Your profile"}</h2>
                        <p className="text-sm text-text/60 break-all">{user?.email}</p>
                        <div className="flex flex-wrap items-center gap-2 mt-3">
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-lg bg-primary/10 text-primary">
                                <ShieldCheckIcon size={14} weight="fill" /> {roleLabel(user?.role)}
                            </span>
                            {since && (
                                <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg bg-text/[0.06] text-text/60">
                                    <CalendarBlankIcon size={14} /> Member since {since}
                                </span>
                            )}
                        </div>
                    </div>
                </div>
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6 items-start">
                <div className="flex flex-col gap-5 sm:gap-6">
                    <Card icon={<IdentificationBadgeIcon size={18} weight="fill" />} title="Account details" subtitle="The details on your NonyFi account.">
                        <div className="divide-y divide-text/[0.06] -my-3">
                            <DetailRow icon={<UserIcon size={16} />} label="Name" value={user?.name} />
                            <DetailRow icon={<EnvelopeSimpleIcon size={16} />} label="Email" value={user?.email} />
                            <DetailRow icon={<PhoneIcon size={16} />} label="Phone" value={user?.phone} mono />
                            <DetailRow icon={<ShieldCheckIcon size={16} />} label="Role" value={roleLabel(user?.role)} />
                        </div>
                    </Card>

                    <Card icon={<MonitorIcon size={18} weight="fill" />} title="Preferences" subtitle="How the dashboard looks on this device.">
                        <div className="flex flex-col gap-3">
                            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-text/[0.04] px-4 py-3">
                                <div>
                                    <p className="text-sm font-medium">Theme</p>
                                    <p className="text-xs text-text/50">Also in the header, next to notifications.</p>
                                </div>
                                <div role="radiogroup" aria-label="Theme" className="flex rounded-lg bg-text/[0.06] p-1">
                                    {themeOptions.map(o => (
                                        <button
                                            key={o.value}
                                            type="button"
                                            role="radio"
                                            aria-checked={theme === o.value}
                                            onClick={() => setTheme(o.value)}
                                            className={`flex items-center gap-1.5 h-8 px-3 rounded-md text-sm transition-colors ${theme === o.value ? "bg-paper text-text shadow-sm" : "text-text/60 hover:text-text"}`}
                                        >
                                            {o.icon}{o.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div className="flex items-center justify-between gap-4 rounded-lg bg-text/[0.04] px-4 py-3">
                                <div>
                                    <p className="text-sm font-medium">Animations</p>
                                    <p className="text-xs text-text/50">Page transitions and hover motion.</p>
                                </div>
                                <Switch checked={animations} onChange={setAnimations} aria-label="Animations" />
                            </div>
                        </div>
                    </Card>
                </div>

                <div className="flex flex-col gap-5 sm:gap-6">
                    <Card icon={<LockKeyIcon size={18} weight="fill" />} title="Password" subtitle="Changing it signs you out on your other devices.">
                        <ChangePasswordForm />
                    </Card>

                    <Card icon={<DevicesIcon size={18} weight="fill" />} title="Sessions" subtitle="Where you're signed in.">
                        <div className="flex flex-col sm:flex-row gap-3">
                            <button
                                type="button"
                                onClick={signOut}
                                className="flex-1 flex items-center justify-center gap-2 h-11 px-4 rounded-lg bg-text/[0.06] text-sm font-medium hover:bg-text/10 transition-colors"
                            >
                                <SignOutIcon size={16} /> Sign out
                            </button>
                            <button
                                type="button"
                                onClick={() => setConfirmAll(true)}
                                className="flex-1 flex items-center justify-center gap-2 h-11 px-4 rounded-lg bg-danger/10 text-danger text-sm font-medium hover:bg-danger/15 transition-colors"
                            >
                                <DevicesIcon size={16} /> Sign out everywhere
                            </button>
                        </div>
                        <p className="text-xs text-text/45 -mt-2">Use "everywhere" if you signed in on a shared or lost device.</p>
                    </Card>
                </div>
            </div>

            <Modal
                open={confirmAll}
                onClose={() => setConfirmAll(false)}
                actions={
                    <>
                        <button type="button" onClick={() => setConfirmAll(false)} className="h-11 px-5 rounded-lg bg-text/[0.06]">Cancel</button>
                        <button type="button" disabled={busy} onClick={signOutEverywhere} className="h-11 px-5 rounded-lg bg-danger text-paper disabled:opacity-60">
                            {busy ? "Signing out…" : "Sign out everywhere"}
                        </button>
                    </>
                }
            >
                <h3 className="text-lg font-semibold">Sign out on every device?</h3>
                <p className="text-sm text-text/60 mt-2">You'll be signed out here and on every other phone or computer, and will need to sign in again.</p>
            </Modal>
        </div>
    )
}

export default Profile
