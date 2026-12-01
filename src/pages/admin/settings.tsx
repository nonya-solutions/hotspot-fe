import { useNavigate } from "react-router"
import { useState, useEffect, useCallback } from "react"
import {
    GearIcon,
    DeviceMobileIcon,
    ChatCircleIcon,
    SlidersIcon,
    CopyIcon,
    EyeIcon,
    CheckCircleIcon,
    WifiHighIcon,
    NetworkIcon,
} from "@phosphor-icons/react"
import Switch from "../../components/Switch"
import { Get, Put } from "../../api/index"

type TabKey = "general" | "routers" | "sms" | "advanced"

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
]

const SectionCard = ({ children }: { children: React.ReactNode }) => (
    <div className="rounded-lg border border-text/10 p-5 flex flex-col gap-4">{children}</div>
)

const Pill = ({ label, icon }: { label: string; icon?: React.ReactNode }) => (
    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-pale text-sm font-medium">
        {icon}{label}
    </span>
)

// ---------- General tab ----------

const GeneralTab = ({ settings, save }: { settings: Record<string, string>; save: (k: string, v: string) => void }) => {
    const [businessName, setBusinessName] = useState(settings["general.businessName"] ?? "")
    const [dirty, setDirty] = useState(false)

    useEffect(() => {
        setBusinessName(settings["general.businessName"] ?? "")
        setDirty(false)
    }, [settings])

    return (
        <SectionCard>
            <div>
                <h3 className="font-semibold">Business details</h3>
                <p className="text-sm text-text/40">Basic information about your hotspot business.</p>
            </div>
            <div className="flex flex-col gap-1">
                <label className="text-sm text-text/60">Business name</label>
                <div className="bg-pale rounded h-12 flex items-center px-4">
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
                <div className="bg-pale rounded h-12 flex items-center px-4 text-sm text-text/70">
                    {settings["general.timezone"] ?? "Africa/Kampala"}
                </div>
            </div>
            {dirty && (
                <button
                    type="button"
                    onClick={() => { save("general.businessName", businessName); setDirty(false) }}
                    className="self-end h-10 px-5 rounded bg-primary text-paper text-sm"
                >
                    Save
                </button>
            )}
        </SectionCard>
    )
}

// ---------- Routers tab ----------

const RoutersTab = ({ settings, save }: { settings: Record<string, string>; save: (k: string, v: string) => void }) => (
    <SectionCard>
        <div>
            <h3 className="font-semibold">Router defaults</h3>
            <p className="text-sm text-text/40">Default behavior applied to newly connected routers.</p>
        </div>
        <div className="flex items-center justify-between bg-pale rounded-lg px-4 py-3">
            <div>
                <p className="text-sm font-medium">Auto-approve new routers</p>
                <p className="text-xs text-text/40">Skip manual approval when a router first connects.</p>
            </div>
            <Switch
                checked={settings["routers.autoApprove"] === "true"}
                onChange={v => save("routers.autoApprove", String(v))}
            />
        </div>
        <div className="flex items-center justify-between bg-pale rounded-lg px-4 py-3">
            <div>
                <p className="text-sm font-medium">Default RADIUS mode</p>
                <p className="text-xs text-text/40">Applied to routers without an explicit override.</p>
            </div>
            <Switch
                checked={settings["routers.defaultRadiusMode"] !== "false"}
                onChange={v => save("routers.defaultRadiusMode", String(v))}
            />
        </div>
    </SectionCard>
)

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
                <div className="flex items-center justify-between border-t border-text/10 pt-4">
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
                <div className="flex items-center justify-between border-t border-text/10 pt-4">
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
                <div className="flex items-center justify-between border-t border-text/10 pt-4 gap-4">
                    <div className="flex items-start gap-3">
                        <span className="text-text/50 mt-0.5">🕐</span>
                        <div>
                            <p className="text-sm font-medium">Delayed Login Reminder</p>
                            <p className="text-xs text-text/40 max-w-md">Minutes after purchase to remind a buyer who hasn't logged in. 0 disables.</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <div className="bg-pale rounded h-11 flex items-center px-3 gap-2 text-sm">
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
                            className="h-11 px-5 rounded bg-primary text-paper text-sm"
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
                <p className="text-sm text-text/40 -mt-2">Per-message rate: UGX {settings["sms.ratePerMessage"] ?? "35"}/SMS</p>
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
            {loading && <p className="text-sm text-text/40">Loading...</p>}
            {!loading && !cmd && <p className="text-sm text-text/40">No router registered yet. Add a router first.</p>}
            {cmd && (
                <>
                    <div className="relative bg-pale rounded-lg p-4 font-mono text-sm leading-relaxed">
                        <code className="break-all">{revealed ? cmd : masked}</code>
                    </div>
                    <div className="flex gap-3">
                        <button type="button" onClick={handleCopy} className="flex items-center gap-2 h-10 px-4 rounded border border-text/10 text-sm">
                            <CopyIcon size={14} />{copied ? "Copied" : "Copy"}
                        </button>
                        <button type="button" onClick={() => setRevealed(r => !r)} className="flex items-center gap-2 h-10 px-4 rounded border border-text/10 text-sm">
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
                    <Pill label="VPN" icon={<WifiHighIcon size={12} />} />
                </div>
                <p className="text-sm text-text/40 mt-1">
                    Temporarily open Winbox on the selected router, see its address, and close it again.
                </p>
            </div>
            <div>
                <button type="button" onClick={() => navigate("/admin/remote")} className="h-10 px-4 rounded border border-text/10 text-sm">
                    Open Remote Access
                </button>
            </div>
        </SectionCard>
    )
}

const CommissionCard = ({ settings, save }: { settings: Record<string, string>; save: (k: string, v: string) => void }) => {
    const [value, setValue] = useState(settings["payments.commissionPercent"] ?? "10")
    useEffect(() => setValue(settings["payments.commissionPercent"] ?? "10"), [settings])
    const commit = () => {
        const n = Math.min(100, Math.max(0, Math.round(Number(value) || 0)))
        setValue(String(n))
        if (String(n) !== (settings["payments.commissionPercent"] ?? "10")) save("payments.commissionPercent", String(n))
    }
    return (
        <SectionCard>
            <div>
                <h3 className="font-semibold">Platform commission</h3>
                <p className="text-sm text-text/40">Share of each sale kept as commission. The dashboard shows the rest as net proceeds.</p>
            </div>
            <div className="flex items-center gap-2">
                <input
                    type="number"
                    min={0}
                    max={100}
                    value={value}
                    onChange={e => setValue(e.target.value)}
                    onBlur={commit}
                    onKeyDown={e => e.key === "Enter" && commit()}
                    className="h-10 w-24 px-3 rounded border border-text/10 bg-transparent"
                    aria-label="Commission percent"
                />
                <span className="text-sm text-text/60">%</span>
            </div>
        </SectionCard>
    )
}

const AdvancedTab = ({ settings, save }: { settings: Record<string, string>; save: (k: string, v: string) => void }) => (
    <div className="flex flex-col gap-4">
        <SectionCard>
            <div>
                <h3 className="font-semibold">Auto-provision sold vouchers</h3>
                <p className="text-sm text-text/40">Push a sold voucher onto the router as a hotspot user automatically.</p>
            </div>
            <Switch
                checked={settings["advanced.autoProvision"] !== "false"}
                onChange={v => save("advanced.autoProvision", String(v))}
            />
        </SectionCard>
        <CommissionCard settings={settings} save={save} />
        <InstallCommandCard />
        <WinboxCommandCard />
    </div>
)

// ---------- Page ----------

const Settings = () => {
    const [activeTab, setActiveTab] = useState<TabKey>("general")
    const [settings, setSettings] = useState<Record<string, string>>({})
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
        setLoading(true)
        Get<{ settings: Record<string, string> }>("settings")
            .then(res => {
                if (res.status < 400) setSettings(res.data.settings ?? {})
                else setError(res.msg)
            })
            .catch(err => setError(err instanceof Error ? err.message : "Failed to load settings"))
            .finally(() => setLoading(false))
    }, [])

    const save = useCallback(async (key: string, value: string) => {
        setSettings(prev => ({ ...prev, [key]: value }))
        try {
            const res = await Put<null, { key: string; value: string }>("settings", { key, value })
            if (res.status >= 400) setError(res.msg)
        } catch (err) {
            setError(err instanceof Error ? err.message : "Failed to save setting")
        }
    }, [])

    const renderTab = () => {
        switch (activeTab) {
            case "general": return <GeneralTab settings={settings} save={save} />
            case "routers": return <RoutersTab settings={settings} save={save} />
            case "sms": return <SmsTab settings={settings} save={save} />
            case "advanced": return <AdvancedTab settings={settings} save={save} />
        }
    }

    return (
        <div className="flex flex-col gap-6">
            <div>
                <h3 className="text-2xl font-bold">Settings</h3>
                <p className="text-sm text-text/40">Manage your platform configuration</p>
            </div>

            {error && (
                <div className="rounded bg-danger/10 text-danger text-sm px-4 py-3 flex items-center justify-between">
                    <span>{error}</span>
                    <button type="button" onClick={() => setError(null)} className="text-danger/60">dismiss</button>
                </div>
            )}

            <div className="flex gap-1 border-b border-text/10 overflow-x-auto">
                {TABS.map(tab => (
                    <button
                        key={tab.key}
                        type="button"
                        onClick={() => setActiveTab(tab.key)}
                        className={`flex items-center gap-2 px-4 py-3 text-sm whitespace-nowrap border-b-2 -mb-px transition-colors ${activeTab === tab.key ? "border-primary text-text" : "border-transparent text-text/40 hover:text-text/70"}`}
                    >
                        {tab.icon}{tab.label}
                    </button>
                ))}
            </div>

            {loading ? <p className="text-sm text-text/40">Loading settings…</p> : renderTab()}
        </div>
    )
}

export default Settings
