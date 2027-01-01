import { useNavigate } from "react-router"
import { useState, useEffect, useCallback, useRef } from "react"
import {
    GearIcon,
    DeviceMobileIcon,
    ChatCircleIcon,
    SlidersIcon,
    CopyIcon,
    EyeIcon,
    CheckCircleIcon,
    WifiHighIcon,
    NetworkIcon, ChatTextIcon } from "@phosphor-icons/react"
import Switch from "../../components/Switch"
import { AppPermissions } from "../../components/PermissionPrompt"
import Dropdown from "../../components/Dropdown"
import Modal from "../../components/Modal"
import PhoneField, { isValidPhone } from "../../components/PhoneField"
import { toE164 } from "../../api/payment"
import { useUiPrefs } from "../../store/ui"
import { bandRange, parseBands } from "../../utils/fees"
import { Get, Post, Put } from "../../api/index"
import { notifySuccess, pretty } from "../../utils/notify"
import { getCurrency } from "../../utils/currency"
import Skeleton from "../../components/Skeleton"
import { SettingsTabSkeleton } from "../../components/PageSkeletons"

/** Free trial lengths offered (minutes); a saved value outside the list is kept. */
const TRIAL_MINUTES = (current?: string) => {
    const opts = ["2", "5", "10", "15", "20", "30", "45", "60", "90", "120"]
    return current && !opts.includes(current) ? [...opts, current].sort((a, b) => Number(a) - Number(b)) : opts
}

/** Saves several settings together; false when it failed. */
type SaveAll = (values: Record<string, string>) => Promise<boolean>

type TabKey = "general" | "routers" | "sms" | "advanced" | "device"

interface TabDef {
    key: TabKey
    label: string
    icon: React.ReactNode
}

const TABS: TabDef[] = [
    { key: "general", label: "General", icon: <GearIcon size={16} /> },
    { key: "routers", label: "Routers", icon: <NetworkIcon size={16} /> },
    { key: "sms", label: "SMS", icon: <ChatCircleIcon size={16} /> },
    { key: "advanced", label: "Advanced", icon: <SlidersIcon size={16} /> },
    { key: "device", label: "This device", icon: <DeviceMobileIcon size={16} /> },
]

const SectionCard = ({ children }: { children: React.ReactNode }) => (
    <div className="rounded-xl p-5 flex flex-col gap-4 bg-pale">{children}</div>
)

const Pill = ({ label, icon }: { label: string; icon?: React.ReactNode }) => (
    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-text/[0.05] text-sm font-medium">
        {icon}{label}
    </span>
)

// ---------- General tab ----------

const GeneralTab = ({ settings, save, saveAll }: { settings: Record<string, string>; save: (k: string, v: string) => void; saveAll: SaveAll }) => {
    const [businessName, setBusinessName] = useState(settings["general.businessName"] ?? "")
    const [dirty, setDirty] = useState(false)

    useEffect(() => {
        setBusinessName(settings["general.businessName"] ?? "")
        setDirty(false)
    }, [settings])

    return (
        <div className="flex flex-col gap-4">
        <SectionCard>
            <div>
                <h3 className="font-semibold">Business details</h3>
                <p className="text-sm text-text/40">Basic information about your hotspot business.</p>
            </div>
            <div className="flex flex-col gap-1">
                <label className="text-sm text-text/60">Business name</label>
                <div className="bg-field rounded-lg h-12 flex items-center px-4 focus-within:ring-2 focus-within:ring-primary/30">
                    <input
                        className="bg-transparent outline-none w-full h-full text-sm"
                        value={businessName}
                        onChange={e => { setBusinessName(e.target.value); setDirty(true) }}
                        placeholder="e.g. Fog7 Networks"
                    />
                </div>
            </div>
            <div className="flex flex-col gap-1">
                <label className="text-sm text-text/60">Timezone</label>
                <div className="bg-text/[0.05] rounded-lg h-12 flex items-center px-4 text-sm text-text/70">
                    {settings["general.timezone"] ?? "Africa/Kampala"}
                </div>
            </div>
            {dirty && (
                <button
                    type="button"
                    onClick={() => { save("general.businessName", businessName); setDirty(false) }}
                    className="self-end h-10 px-5 rounded-lg bg-primary text-paper text-sm"
                >
                    Save
                </button>
            )}
        </SectionCard>
        <SupportCard settings={settings} saveAll={saveAll} />
        <PortalColorCard settings={settings} save={save} />
        <InterfaceCard />
        </div>
    )
}

// ---------- Support contacts ----------

const SUPPORT_KEYS = ["general.supportPhone", "general.supportPhone2"] as const

// Up to two numbers customers can tap to call on the hotspot login page.
const SupportCard = ({ settings, saveAll }: { settings: Record<string, string>; saveAll: SaveAll }) => {
    const [saved1, saved2] = SUPPORT_KEYS.map(k => (settings[k] ? toE164(settings[k]) : ""))
    const [first, setFirst] = useState(saved1)
    const [second, setSecond] = useState(saved2)
    const [saving, setSaving] = useState(false)

    useEffect(() => { setFirst(saved1); setSecond(saved2) }, [saved1, saved2])

    const dirty = first !== saved1 || second !== saved2
    const valid = [first, second].every(p => !p || isValidPhone(p))
    const submit = async () => {
        // No gap and no repeat: a lone number is always the first one.
        const [a = "", b = ""] = [...new Set([first, second].filter(Boolean))]
        setSaving(true)
        if (await saveAll({ [SUPPORT_KEYS[0]]: a, [SUPPORT_KEYS[1]]: b })) { setFirst(a); setSecond(b) }
        setSaving(false)
    }

    return (
        <SectionCard>
            <div>
                <h3 className="font-semibold">Support contacts</h3>
                <p className="text-sm text-text/40">Numbers customers can tap to call from your hotspot login page. Add up to two, or leave both empty to show none.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <PhoneField label="Support number" value={first} onChange={setFirst} />
                <PhoneField label="Second number (optional)" value={second} onChange={setSecond} />
            </div>
            {dirty && (
                <button
                    type="button"
                    onClick={submit}
                    disabled={!valid || saving}
                    className="self-end h-10 px-5 rounded-lg bg-primary text-paper text-sm disabled:opacity-50"
                >
                    {saving ? "Saving…" : "Save"}
                </button>
            )}
        </SectionCard>
    )
}

// ---------- Portal colour ----------

const DEFAULT_PORTAL_COLOR = "#4cc38a"
const PORTAL_SWATCHES = ["#4cc38a", "#1e8c78", "#2563eb", "#7c3aed", "#db2777", "#dc2626", "#ea580c", "#f5b400", "#0f766e", "#334155"]

/** "#abc" / "abc" / "#AABBCC" → "#aabbcc", or "" when not a hex colour. */
const normalizeHex = (v: string) => {
    let h = v.trim().replace(/^#/, "").toLowerCase()
    if (/^[0-9a-f]{3}$/.test(h)) h = h.split("").map(c => c + c).join("")
    return /^[0-9a-f]{6}$/.test(h) ? `#${h}` : ""
}

/** Near-black or white, whichever reads better on the colour. */
const inkFor = (hex: string) => {
    const n = parseInt(hex.slice(1), 16)
    const lin = (c: number) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }
    const l = 0.2126 * lin(n >> 16 & 255) + 0.7152 * lin(n >> 8 & 255) + 0.0722 * lin(n & 255)
    return (1.05) / (l + 0.05) > (l + 0.05) / 0.0553 ? "#ffffff" : "#06130d"
}

// The main colour of the hotspot login page. Saved as soon as it is
// picked: pages open on customers' phones repaint within a second, and
// the routers get the new page a few seconds later.
const PortalColorCard = ({ settings, save }: { settings: Record<string, string>; save: (k: string, v: string) => void }) => {
    const saved = normalizeHex(settings["portal.primaryColor"] ?? "") || DEFAULT_PORTAL_COLOR
    const [color, setColor] = useState(saved)
    const [text, setText] = useState(saved)
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
    const sent = useRef(saved)

    // Follow the stored value only when it changed elsewhere (first load),
    // not when it is the echo of what this card just saved.
    useEffect(() => {
        if (saved !== sent.current) { sent.current = saved; setColor(saved); setText(saved) }
    }, [saved])
    useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])

    const commit = (hex: string) => {
        if (timer.current) { clearTimeout(timer.current); timer.current = null }
        if (hex === sent.current) return
        sent.current = hex
        save("portal.primaryColor", hex)
    }
    // Swatches save at once; the picker and typing save once the colour
    // stops changing, so dragging across the picker is one save.
    const pick = (hex: string, now = false) => {
        setColor(hex); setText(hex)
        if (now) { commit(hex); return }
        if (timer.current) clearTimeout(timer.current)
        timer.current = setTimeout(() => commit(hex), 350)
    }
    const valid = normalizeHex(text)
    const ink = inkFor(color)

    return (
        <SectionCard>
            <div>
                <h3 className="font-semibold">Portal colour</h3>
                <p className="text-sm text-text/40">The main colour of your hotspot login page: buttons, prices and highlights. Changes apply instantly, including on pages already open on customers' phones.</p>
            </div>

            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Preset colours">
                {PORTAL_SWATCHES.map(c => (
                    <button
                        key={c}
                        type="button"
                        role="radio"
                        aria-checked={color === c}
                        aria-label={c}
                        onClick={() => pick(c, true)}
                        className={`size-9 rounded-full flex items-center justify-center transition-transform hover:scale-105 ${color === c ? "ring-2 ring-offset-2 ring-text/40 ring-offset-pale" : ""}`}
                        style={{ background: c }}
                    >
                        {color === c && <CheckCircleIcon size={16} weight="fill" color={inkFor(c)} />}
                    </button>
                ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-3 sm:items-end">
                <div className="flex flex-col gap-1 flex-1 min-w-0">
                    <label className="text-sm text-text/60" htmlFor="portal-color-hex">Custom colour</label>
                    <div className="bg-field rounded-lg h-12 flex items-center gap-3 pl-2 pr-4 focus-within:ring-2 focus-within:ring-primary/30">
                        <label className="relative size-8 shrink-0 rounded-md overflow-hidden cursor-pointer" style={{ background: color }} title="Pick a colour">
                            <input
                                type="color"
                                value={color}
                                onChange={e => pick(e.target.value.toLowerCase())}
                                className="absolute inset-0 opacity-0 cursor-pointer"
                                aria-label="Pick a colour"
                            />
                        </label>
                        <input
                            id="portal-color-hex"
                            className="bg-transparent outline-none w-full h-full text-sm font-mono uppercase"
                            value={text}
                            maxLength={7}
                            spellCheck={false}
                            onChange={e => { setText(e.target.value); const h = normalizeHex(e.target.value); if (h && e.target.value.replace("#", "").length === 6) pick(h) }}
                            onBlur={() => { const h = normalizeHex(text); if (h) pick(h, true); else setText(color) }}
                            onKeyDown={e => { if (e.key === "Enter") { const h = normalizeHex(text); if (h) pick(h, true) } }}
                            placeholder="#4CC38A"
                        />
                    </div>
                    {text && !valid && <p className="text-xs text-red-500">Enter a hex colour like #4CC38A.</p>}
                </div>

                {/* Preview on the portal's own dark surface */}
                <div className="rounded-lg bg-[#0b0f14] p-3 flex items-center gap-3 sm:w-64">
                    <span className="flex-1 h-9 rounded-md flex items-center justify-center text-xs font-semibold" style={{ background: color, color: ink }}>Connect</span>
                    <span className="text-xs font-bold" style={{ color }}>UGX 1,000</span>
                </div>
            </div>

            {color !== DEFAULT_PORTAL_COLOR && (
                <div className="flex justify-end">
                    <button type="button" onClick={() => pick(DEFAULT_PORTAL_COLOR, true)} className="h-10 px-4 rounded-lg text-sm text-text/60 hover:text-text">
                        Reset to default
                    </button>
                </div>
            )}
        </SectionCard>
    )
}

// Per-device interface preferences.
const InterfaceCard = () => {
    const { animations, setAnimations } = useUiPrefs()
    return (
        <SectionCard>
            <div>
                <h3 className="font-semibold">Interface</h3>
                <p className="text-sm text-text/50">How the app looks and moves on this device.</p>
            </div>
            <div className="flex items-center justify-between gap-4 rounded-lg bg-text/[0.04] px-4 py-3">
                <div>
                    <p className="text-sm font-medium">Animations</p>
                    <p className="text-xs text-text/50">Page transitions, soft reveals and hover motion. Turn off for a calmer, instant interface.</p>
                </div>
                <Switch checked={animations} onChange={setAnimations} aria-label="Animations" />
            </div>
        </SectionCard>
    )
}

// ---------- Routers tab ----------

const RoutersTab = ({ settings, save }: { settings: Record<string, string>; save: (k: string, v: string) => void }) => (
    <div className="flex flex-col gap-4">
        <SectionCard>
            <div>
                <h3 className="font-semibold">Router defaults</h3>
                <p className="text-sm text-text/40">Default behavior applied to newly connected routers.</p>
            </div>
            <div className="flex items-center justify-between bg-text/[0.05] rounded-lg px-4 py-3">
                <div>
                    <p className="text-sm font-medium">Auto-approve new routers</p>
                    <p className="text-xs text-text/40">Skip manual approval when a router first connects.</p>
                </div>
                <Switch
                    checked={settings["routers.autoApprove"] === "true"}
                    onChange={v => save("routers.autoApprove", String(v))}
                />
            </div>
            <div className="flex items-center justify-between bg-text/[0.05] rounded-lg px-4 py-3">
                <div>
                    <p className="text-sm font-medium">Manage logins from NonyFi</p>
                    <p className="text-xs text-text/40">Voucher logins are checked by NonyFi instead of the router. Applies to routers you haven't set yourself.</p>
                </div>
                <Switch
                    checked={settings["routers.defaultRadiusMode"] !== "false"}
                    onChange={v => save("routers.defaultRadiusMode", String(v))}
                />
            </div>
        </SectionCard>
        <FreeAccessCard settings={settings} save={save} />
        <TrialCard settings={settings} save={save} />
        <SectionCard>
            <div>
                <h3 className="font-semibold">Connection sharing</h3>
                <p className="text-sm text-text/40">Stops customers from passing their connection on to other devices.</p>
            </div>
            <div className="flex items-center justify-between gap-4 bg-text/[0.05] rounded-lg px-4 py-3">
                <div>
                    <p className="text-sm font-medium">Block phone hotspots</p>
                    <p className="text-xs text-text/40 max-w-md">Devices connected through a customer's phone get no internet. Extra access points must be in bridge (access point) mode, not router mode.</p>
                </div>
                <Switch
                    checked={settings["portal.blockTethering"] !== "false"}
                    onChange={v => save("portal.blockTethering", String(v))}
                    aria-label="Block phone hotspots"
                />
            </div>
        </SectionCard>
    </div>
)

const FREE_SHOWN = "portal.freeAccessShown"

// Free access: only where the super admin has allowed it. The owner may turn
// it off; only the super admin can turn it on again.
const FreeAccessCard = ({ settings, save }: { settings: Record<string, string>; save: (k: string, v: string) => void }) => {
    const [confirm, setConfirm] = useState(false)
    if (settings["portal.freeAccess"] !== "true") return null
    const on = settings[FREE_SHOWN] !== "false"
    const minutes = Number(settings["portal.freeAccessMinutes"]) || 480
    const time = minutes >= 120 && minutes % 60 === 0 ? `${minutes / 60} hours` : `${minutes} minutes`
    const mbps = Number(settings["portal.freeAccessSpeedMbps"])
    return (
        <SectionCard>
            <div>
                <h3 className="font-semibold">Free access</h3>
                <p className="text-sm text-text/40">A free choice on your login page: one tap connects, no payment, and the same person can use it again.</p>
            </div>
            <div className="flex items-center justify-between gap-4 bg-text/[0.05] rounded-lg px-4 py-3">
                <div>
                    <p className="text-sm font-medium">Offer free access</p>
                    <p className="text-xs text-text/40 max-w-md">
                        {on ? <>{time} each time, {mbps > 0 ? `up to ${mbps} Mbps` : "no speed limit"}. Once you turn it off, only NonyFi can turn it on again.</> : "You turned this off. Contact NonyFi support to turn it on again."}
                    </p>
                </div>
                <Switch checked={on} disabled={!on} onChange={() => setConfirm(true)} aria-label="Offer free access" />
            </div>
            <Modal
                open={confirm}
                onClose={() => setConfirm(false)}
                actions={
                    <>
                        <button type="button" onClick={() => setConfirm(false)} className="h-10 px-5 rounded-lg text-sm bg-text/[0.05]">Cancel</button>
                        <button type="button" onClick={() => { setConfirm(false); save(FREE_SHOWN, "false") }} className="h-10 px-5 rounded-lg text-sm bg-danger text-white">Turn off</button>
                    </>
                }
            >
                <h3 className="text-lg font-semibold">Turn off free access?</h3>
                <p className="mt-2 text-sm text-text/60">Everyone on free access is disconnected now. You can't turn it back on yourself: only NonyFi can.</p>
            </Modal>
        </SectionCard>
    )
}

// Free trial on the hotspot login page: off unless the admin turns it on.
const TrialCard = ({ settings, save }: { settings: Record<string, string>; save: (k: string, v: string) => void }) => {
    const on = settings["portal.trialEnabled"] === "true"
    return (
        <SectionCard>
            <div>
                <h3 className="font-semibold">Free trial</h3>
                <p className="text-sm text-text/40">Optional. Shows "Try free" on the hotspot login page so customers can test the WiFi before buying.</p>
            </div>
            <div className="flex items-center justify-between gap-4 bg-text/[0.05] rounded-lg px-4 py-3">
                <div className="flex items-start gap-3">
                    <span className="text-text/50 mt-0.5"><WifiHighIcon size={18} /></span>
                    <div>
                        <p className="text-sm font-medium">Offer a free trial</p>
                        <p className="text-xs text-text/40 max-w-md">Each device (by MAC address) gets this much time once a day, without a code. Changes reach your routers within seconds.</p>
                    </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                    {on && (
                        <Dropdown
                            variant="compact"
                            value={settings["portal.trialMinutes"] ?? "5"}
                            onChange={v => save("portal.trialMinutes", v)}
                            options={TRIAL_MINUTES(settings["portal.trialMinutes"]).map(m => ({ value: m, label: Number(m) >= 60 ? `${Number(m) / 60} hr${Number(m) > 60 ? "s" : ""}` : `${m} min` }))}
                        />
                    )}
                    <Switch checked={on} onChange={v => save("portal.trialEnabled", String(v))} aria-label="Offer a free trial" />
                </div>
            </div>
        </SectionCard>
    )
}

// ---------- SMS tab ----------

const SmsTab = ({ settings, save }: { settings: Record<string, string>; save: (k: string, v: string) => void }) => {
    const [reminderMinutes, setReminderMinutes] = useState(settings["sms.loginReminderMinutes"] ?? "0")

    useEffect(() => {
        setReminderMinutes(settings["sms.loginReminderMinutes"] ?? "0")
    }, [settings])

    return (
        <div className="flex flex-col gap-4">
            <SectionCard>
                <div>
                    <h3 className="font-semibold">Event Notifications</h3>
                    <p className="text-sm text-text/40">Configure which events trigger an SMS to your clients.</p>
                </div>
                <div className="flex items-center justify-between pt-4">
                    <div className="flex items-start gap-3">
                        <span className="text-text/50 mt-0.5"><DeviceMobileIcon size={18} /></span>
                        <div>
                            <p className="text-sm font-medium">Agent Sales</p>
                            <p className="text-xs text-text/40 max-w-md">Send an SMS when an agent registers a voucher for a customer.</p>
                        </div>
                    </div>
                    <Switch
                        checked={settings["sms.agentSales"] === "true"}
                        onChange={v => save("sms.agentSales", String(v))}
                    />
                </div>
                <div className="flex items-center justify-between pt-4 gap-4">
                    <div className="flex items-start gap-3">
                        <span className="text-text/50 mt-0.5"><ChatTextIcon size={18} /></span>
                        <div>
                            <p className="text-sm font-medium">Text the Voucher Code</p>
                            <p className="text-xs text-text/40 max-w-md">SMS the code to the buyer's phone after every purchase - on the portal, from the dashboard or by an agent. Each text costs {getCurrency()} {Number(settings["sms.ratePerMessage"] ?? "35").toLocaleString()}, taken from your wallet.</p>
                        </div>
                    </div>
                    <Switch
                        checked={settings["notifications.smsVoucher"] === "true"}
                        onChange={v => save("notifications.smsVoucher", String(v))}
                    />
                </div>
                <div className="flex items-center justify-between pt-4">
                    <div className="flex items-start gap-3">
                        <span className="text-text/50 mt-0.5"><DeviceMobileIcon size={18} /></span>
                        <div>
                            <p className="text-sm font-medium">Realtime Mobile Money Purchases</p>
                            <p className="text-xs text-text/40 max-w-md">Send the buyer their code as soon as payment clears.</p>
                        </div>
                    </div>
                    <Switch
                        checked={settings["sms.realtimePurchases"] === "true"}
                        onChange={v => save("sms.realtimePurchases", String(v))}
                    />
                </div>
                <div className="flex items-center justify-between pt-4 gap-4">
                    <div className="flex items-start gap-3">
                        <span className="text-text/50 mt-0.5">🕐</span>
                        <div>
                            <p className="text-sm font-medium">Delayed Login Reminder</p>
                            <p className="text-xs text-text/40 max-w-md">Minutes after purchase to remind a buyer who hasn't logged in. 0 disables.</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <div className="bg-field rounded-lg h-11 flex items-center px-3 gap-2 text-sm focus-within:ring-2 focus-within:ring-primary/30">
                            <span className="text-text/40">In</span>
                            <input
                                type="text"
                                className="bg-transparent outline-none w-10 text-center"
                                value={reminderMinutes}
                                onChange={e => setReminderMinutes(e.target.value.replace(/\D/g, "") || "0")}
                            />
                            <span className="text-text/40">minutes</span>
                        </div>
                        <button
                            type="button"
                            onClick={() => save("sms.loginReminderMinutes", reminderMinutes)}
                            className="h-11 px-5 rounded-lg bg-primary text-paper text-sm"
                        >
                            Save
                        </button>
                    </div>
                </div>
            </SectionCard>

            <SectionCard>
                <div className="flex items-center gap-2">
                    <span className="text-text/50">💳</span>
                    <h3 className="font-semibold">Platform SMS Billing</h3>
                </div>
                <p className="text-sm text-text/40 -mt-2">Per-message rate: {getCurrency()} {settings["sms.ratePerMessage"] ?? "35"}/SMS</p>
            </SectionCard>
        </div>
    )
}

// ---------- Advanced tab ----------

interface RouterCheckResponse {
    hasRouter: boolean
    connected: boolean
    cmd?: string
}

const InstallCommandCard = () => {
    const [cmd, setCmd] = useState<string | null>(null)
    const [loading, setLoading] = useState(true)
    const [revealed, setRevealed] = useState(false)
    const [copied, setCopied] = useState(false)

    useEffect(() => {
        Get<RouterCheckResponse>("router/check")
            .then(res => {
                if (res.status < 400 && res.data.cmd) setCmd(res.data.cmd)
            })
            .catch(() => {})
            .finally(() => setLoading(false))
    }, [])

    const handleCopy = async () => {
        if (!cmd) return
        await navigator.clipboard.writeText(cmd)
        setCopied(true)
        setTimeout(() => setCopied(false), 1500)
    }

    const masked = cmd?.replace(/Bearer [A-Za-z0-9._-]+/g, 'Bearer ****') ?? ""

    return (
        <SectionCard>
            <div>
                <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-semibold">Router Installation Command</h3>
                    <Pill label="Ready" icon={<CheckCircleIcon size={12} weight="fill" />} />
                </div>
                <p className="text-sm text-text/40 mt-1">Run this command on your MikroTik to connect it to this platform.</p>
            </div>
            {loading && <Skeleton className="h-24" />}
            {!loading && !cmd && <p className="text-sm text-text/40">No router registered yet. Add a router first.</p>}
            {cmd && (
                <>
                    <div className="relative bg-text/[0.05] rounded-lg p-4 font-mono text-sm leading-relaxed">
                        <code className="break-all">{revealed ? cmd : masked}</code>
                    </div>
                    <div className="flex gap-3">
                        <button type="button" onClick={handleCopy} className="flex items-center gap-2 h-10 px-4 rounded-lg text-sm bg-text/[0.04]">
                            <CopyIcon size={14} />{copied ? "Copied" : "Copy"}
                        </button>
                        <button type="button" onClick={() => setRevealed(r => !r)} className="flex items-center gap-2 h-10 px-4 rounded-lg text-sm bg-text/[0.04]">
                            <EyeIcon size={14} />{revealed ? "Hide" : "Show"}
                        </button>
                    </div>
                </>
            )}
        </SectionCard>
    )
}

const WinboxCommandCard = () => {
    const navigate = useNavigate()
    return (
        <SectionCard>
            <div>
                <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-semibold">Remote Winbox access</h3>
                    <Pill label="Secure" icon={<WifiHighIcon size={12} />} />
                </div>
                <p className="text-sm text-text/40 mt-1">
                    Temporarily open Winbox on the selected router, see its address, and close it again.
                </p>
            </div>
            <div>
                <button type="button" onClick={() => navigate("/admin/remote")} className="h-10 px-4 rounded-lg text-sm bg-text/[0.04]">
                    Open Remote Access
                </button>
            </div>
        </SectionCard>
    )
}

// Commission and fees are platform policy, set by the super admin. The
// tenant sees what applies to them but cannot change it.
const PlatformFeesCard = ({ settings }: { settings: Record<string, string> }) => {
    const ugx = (v?: string) => `${getCurrency()} ${Number(v || 0).toLocaleString()}`
    const mmFee = settings["disbursements.mobileMoneyFeePercent"]
    const rows: [string, string][] = [
        ["Platform commission", `${settings["payments.commissionPercent"] ?? "10"}% of each Mobile Money sale`],
        ["Voucher sale fee", `${settings["payments.voucherFeePercent"] ?? "3"}% of the price, taken from your wallet when a printed, agent or dashboard voucher is first used`],
        ["Top-up fee", Number(settings["payments.topupFeePercent"] || 0) > 0 ? `${settings["payments.topupFeePercent"]}% of each wallet top-up` : "None"],
        ["SMS rate", `${ugx(settings["sms.ratePerMessage"] ?? "35")} per message`],
        ["Mobile Money payout fee", mmFee ? `${mmFee}% of the amount` : `${bandRange(settings["disbursements.mobileMoneyFeeBands"]) || "By amount"}, by amount (MTN tariff)`],
        ["Minimum payout", ugx(settings["disbursements.minimumAmount"] ?? "1000")],
        ["Maximum payout", ugx(settings["disbursements.maximumAmount"] ?? "10000000")],
    ]
    const bands = mmFee ? [] : parseBands(settings["disbursements.mobileMoneyFeeBands"])
    return (
        <SectionCard>
            <div>
                <h3 className="font-semibold">Platform fees</h3>
                <p className="text-sm text-text/40">Set by the platform administrator. Your dashboard shows sales net of commission.</p>
            </div>
            <div className="divide-y divide-text/5 -my-2">
                {rows.map(([k, v]) => (
                    <div key={k} className="flex items-center justify-between gap-4 py-2 text-sm">
                        <span className="text-text/60">{k}</span>
                        <span className="font-medium text-right">{v}</span>
                    </div>
                ))}
            </div>
            {bands.length > 0 && (
                <details className="rounded-lg bg-text/[0.04] px-4 py-3 text-sm">
                    <summary className="cursor-pointer select-none text-text/70">Mobile Money fee by amount</summary>
                    <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 tabular-nums">
                        {bands.map(b => (
                            <div key={b.min} className="contents">
                                <span className="text-text/60">{b.min.toLocaleString()} – {b.max.toLocaleString()}</span>
                                <span className="text-right font-medium">{getCurrency()} {b.fee.toLocaleString()}</span>
                            </div>
                        ))}
                    </div>
                </details>
            )}
        </SectionCard>
    )
}

const AdvancedTab = ({ settings }: { settings: Record<string, string> }) => (
    <div className="flex flex-col gap-4">
        <PlatformFeesCard settings={settings} />
        <InstallCommandCard />
        <WinboxCommandCard />
    </div>
)

// ---------- Page ----------

const Settings = () => {
    const [activeTab, setActiveTab] = useState<TabKey>("general")
    const [settings, setSettings] = useState<Record<string, string>>({})
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        setLoading(true)
        Get<{ settings: Record<string, string>; platform?: Record<string, string> }>("settings")
            .then(res => {
                // Platform values (commission, SMS rate, payout fees) are
                // read-only and use their own keys, so merging is safe.
                if (res.status < 400) setSettings({ ...(res.data.settings ?? {}), ...(res.data.platform ?? {}) })
            })
            .catch(() => { /* already shown as a toast by the API client */ })
            .finally(() => setLoading(false))
    }, [])

    const save = useCallback(async (key: string, value: string) => {
        setSettings(prev => ({ ...prev, [key]: value }))
        try {
            const res = await Put<null, { key: string; value: string }>("settings", { key, value })
            if (res.status < 400) notifySuccess(pretty(res.msg, "Setting saved"))
        } catch {
            // already shown as a toast by the API client
        }
    }, [])

    const saveAll: SaveAll = useCallback(async values => {
        try {
            const res = await Post<Record<string, string>, { settings: Record<string, string> }>("settings/bulk", { settings: values })
            if (res.status >= 400) return false
            setSettings(prev => ({ ...prev, ...values }))
            notifySuccess(pretty(res.msg, "Settings saved"))
            return true
        } catch {
            return false // already shown as a toast by the API client
        }
    }, [])

    const renderTab = () => {
        switch (activeTab) {
            case "general": return <GeneralTab settings={settings} save={save} saveAll={saveAll} />
            case "routers": return <RoutersTab settings={settings} save={save} />
            case "sms": return <SmsTab settings={settings} save={save} />
            case "advanced": return <AdvancedTab settings={settings} />
            case "device": return <AppPermissions />
        }
    }

    return (
        <div className="flex flex-col gap-6">
            <div>
                <h3 className="text-2xl font-bold">Settings</h3>
                <p className="text-sm text-text/40">Manage your platform configuration</p>
            </div>


            <div className="flex gap-1 overflow-x-auto">
                {TABS.map(tab => (
                    <button
                        key={tab.key}
                        type="button"
                        onClick={() => setActiveTab(tab.key)}
                        className={`flex items-center gap-2 px-4 py-3 text-sm whitespace-nowrap border-b-2 -mb-px transition-colors ${activeTab === tab.key ? "text-text" : "text-text/40 hover:text-text/70"}`}
                    >
                        {tab.icon}{tab.label}
                    </button>
                ))}
            </div>

            {loading ? <SettingsTabSkeleton /> : renderTab()}
        </div>
    )
}

export default Settings
