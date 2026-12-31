import { useEffect, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ArrowsClockwiseIcon, KeyIcon, LinkIcon, PauseIcon, PlayIcon, PlusIcon } from "@phosphor-icons/react"
import { pppoeApi, pppoeKeys, type BillingStart, type PPPoEInput, type PPPoEUser } from "../../api/pppoe"
import { whatsappLink } from "../../api/agent"
import { useLive } from "../../live/stream"
import CodeBox from "../../components/CodeBox"
import ConsoleTable, { Td } from "../../components/ConsoleTable"
import Dropdown from "../../components/Dropdown"
import Modal from "../../components/Modal"
import PhoneField, { isValidPhone } from "../../components/PhoneField"
import SearchField from "../../components/SearchField"
import StatusPill, { type StatusPillProps } from "../../components/StatusPill"
import Switch from "../../components/Switch"
import { SkeletonList } from "../../components/Skeleton"
import { RowActionsMenu } from "../../components/Table"
import { formatUGX } from "../../components/core"
import { copyNow } from "../../components/setup/routerProbe"
import PackageFormModal from "../../forms/package"
import type { Package } from "./packages"
import { formatBytes } from "../../utils/format"
import { masked, noFill } from "../../utils/noFill"
import { notifyError, notifySuccess } from "../../utils/notify"
import { matches } from "../../utils/search"

type Tab = "customers" | "plans" | "routers"

const input = "bg-field rounded-lg h-12 w-full px-4 outline-none focus:ring-2 focus:ring-primary/30"
const label = "text-sm text-text/60 mb-1 block"
const plain = "h-11 px-5 rounded-lg bg-text/[0.04] disabled:opacity-50"
const primary = "h-11 px-5 rounded-lg bg-primary text-paper disabled:opacity-50"

const day = (iso: string) => new Date(iso).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" })
const expired = (u: PPPoEUser) => u.expiresAt !== null && new Date(u.expiresAt).getTime() <= Date.now()
const usedUp = (u: PPPoEUser) => u.limitBytes > 0 && u.usedBytes >= u.limitBytes
const payLink = (u: PPPoEUser) => `${window.location.origin}/pay/${u.payKey}`

const state = (u: PPPoEUser): { status: string; tone: StatusPillProps["tone"] } => {
    if (u.disabled) return { status: "Paused", tone: "neutral" }
    if (expired(u)) return { status: "Expired", tone: "warning" }
    if (usedUp(u)) return { status: "Data used up", tone: "warning" }
    if (u.online) return { status: "Online", tone: "positive" }
    return u.expiresAt ? { status: "Offline", tone: "neutral" } : { status: "Not used yet", tone: "neutral" }
}
const until = (u: PPPoEUser) => u.expiresAt ? day(u.expiresAt) : "Starts on first use"
const usage = (u: PPPoEUser) => u.limitBytes ? `${formatBytes(u.usedBytes)} of ${formatBytes(u.limitBytes)}` : formatBytes(u.usedBytes)

/** The platform's fee when the customer pays the owner directly. */
const cashFee = (plan: Package | undefined, percent: number) => Math.round((Number(plan?.price) || 0) * percent / 100)

const emptyForm: PPPoEInput = { name: "", phone: "", username: "", password: "", address: "", packageId: 0, starts: "first_use" }

const STARTS: { value: BillingStart; label: string }[] = [
    { value: "first_use", label: "When they first connect" },
    { value: "now", label: "Now (already paid)" },
    { value: "payment", label: "When they pay online" },
]

/** Add or edit a customer. */
const CustomerForm = ({ open, editing, plans, cashFeePercent, onClose, onSaved }: {
    open: boolean
    editing: PPPoEUser | null
    plans: Package[]
    cashFeePercent: number
    onClose: () => void
    /** Gives the password of a new account. */
    onSaved: (user: PPPoEUser, password?: string) => void
}) => {
    const [form, setForm] = useState(emptyForm)
    useEffect(() => {
        if (!open) return
        setForm(editing
            ? { name: editing.name, phone: editing.phone, username: editing.username, password: "", address: editing.address, packageId: editing.packageId, starts: "first_use" }
            : emptyForm)
    }, [open, editing])
    const set = (v: Partial<PPPoEInput>) => setForm(f => ({ ...f, ...v }))

    const save = useMutation({
        mutationFn: async () => {
            if (editing) return { user: await pppoeApi.update(editing.id, form) }
            return pppoeApi.create(form)
        },
        onSuccess: (r: { user: PPPoEUser; password?: string }) => onSaved(r.user, r.password),
    })
    // Plans that are off can stay on customers who already have them.
    const choices = plans.filter(p => p.isActive || p.ID === editing?.packageId)
    const fee = cashFee(plans.find(p => p.ID === form.packageId), cashFeePercent)
    const ready = Boolean(form.name.trim() && form.packageId && (!form.phone || isValidPhone(form.phone)))

    return (
        <Modal
            open={open}
            onClose={onClose}
            position="right"
            actions={
                <>
                    <button type="button" onClick={onClose} className={plain}>Cancel</button>
                    <button type="submit" form="pppoe-customer" disabled={!ready || save.isPending} className={primary}>
                        {save.isPending ? "Saving…" : editing ? "Save changes" : "Add customer"}
                    </button>
                </>
            }
        >
            <form id="pppoe-customer" className="flex flex-col gap-4" onSubmit={e => { e.preventDefault(); if (ready && !save.isPending) save.mutate() }}>
                <h3 className="text-lg font-semibold">{editing ? "Edit customer" : "New customer"}</h3>
                <label>
                    <span className={label}>Name</span>
                    <input className={input} value={form.name} maxLength={100} onChange={e => set({ name: e.target.value })} />
                </label>
                <PhoneField label="Phone (optional)" value={form.phone} onChange={phone => set({ phone })} validate />
                <label>
                    <span className={label}>Where it's installed (optional)</span>
                    <input className={input} value={form.address} maxLength={300} onChange={e => set({ address: e.target.value })} placeholder="e.g. Plot 12, Kireka" />
                </label>
                <Dropdown
                    label="Plan"
                    value={form.packageId ? String(form.packageId) : ""}
                    placeholder={choices.length ? "Choose a plan" : "Add a plan first"}
                    options={choices.map(p => ({ value: String(p.ID), label: `${p.name} · ${formatUGX(Number(p.price) || 0)}` }))}
                    onChange={v => set({ packageId: Number(v) })}
                />
                {!editing && <Dropdown label="Paid time starts" value={form.starts} options={STARTS} onChange={starts => set({ starts })} />}
                {!editing && form.starts !== "payment" && fee > 0 && (
                    <p className="-mt-2 text-xs text-text/60">The first period counts as paid to you directly. A fee of <span className="font-medium text-text">{formatUGX(fee)}</span> ({cashFeePercent}%) is taken from your wallet.</p>
                )}
                <label>
                    <span className={label}>Username</span>
                    <input {...noFill} className={input} value={form.username} maxLength={32} onChange={e => set({ username: e.target.value })}
                        placeholder={editing ? "" : "Leave empty for an account number"} />
                </label>
                <label>
                    <span className={label}>{editing ? "New password (optional)" : "Password"}</span>
                    <input {...noFill} className={`${input} ${masked}`} value={form.password} maxLength={64} onChange={e => set({ password: e.target.value })}
                        placeholder={editing ? "Leave empty to keep the current one" : "Leave empty to make one"} />
                </label>
                {editing && <p className="text-xs text-text/50">Changing the plan, username or password disconnects them for a moment. A new username or password must also be entered in their router.</p>}
            </form>
        </Modal>
    )
}

/** What the customer types into their own router, and their payment link. */
const LoginModal = ({ user, password, onClose }: { user: PPPoEUser | null; password: string; onClose: () => void }) => {
    if (!user) return null
    const message = `Hi ${user.name.split(" ")[0]}, here are your internet details.\n\n` +
        `In your router, set the internet connection type to PPPoE and enter:\nUsername: ${user.username}\nPassword: ${password}\n\n` +
        `Pay or renew here: ${payLink(user)}`
    return (
        <Modal open onClose={onClose} actions={<button type="button" onClick={onClose} className={plain}>Done</button>}>
            <div className="flex flex-col gap-4">
                <div>
                    <h3 className="text-lg font-semibold">{user.name}'s connection</h3>
                    <p className="text-sm text-text/60">In the customer's router, set the internet connection type to PPPoE and enter these.</p>
                </div>
                <CodeBox label="Username" code={user.username} />
                <CodeBox label="Password" code={password} />
                <div className="flex flex-wrap gap-2">
                    <a href={whatsappLink(message, user.phone)} target="_blank" rel="noopener noreferrer" className={`${primary} flex items-center`}>Send on WhatsApp</a>
                    <button type="button" className={plain} onClick={() => copyNow(message) ? notifySuccess("Message copied") : notifyError("Couldn't copy the message")}>Copy message</button>
                </div>
            </div>
        </Modal>
    )
}

type Ask = { user: PPPoEUser; what: "renew" | "remove" }

const PPPoE = () => {
    const qc = useQueryClient()
    const { data, isLoading } = useQuery({ queryKey: pppoeKeys.list, queryFn: pppoeApi.list })
    const plansQuery = useQuery({ queryKey: pppoeKeys.plans, queryFn: pppoeApi.plans })
    const plans = plansQuery.data ?? []
    const refresh = () => void qc.invalidateQueries({ queryKey: pppoeKeys.all })
    useLive(["pppoe", "package"], refresh)

    const [tab, setTab] = useState<Tab>("customers")
    const [search, setSearch] = useState("")
    const [form, setForm] = useState<{ editing: PPPoEUser | null } | null>(null)
    const [login, setLogin] = useState<{ user: PPPoEUser; password: string } | null>(null)
    const [ask, setAsk] = useState<Ask | null>(null)
    const [plan, setPlan] = useState<{ editing: Package | null } | null>(null)

    const showLogin = useMutation({
        mutationFn: async (user: PPPoEUser) => ({ user, password: (await pppoeApi.login(user.id)).password }),
        onSuccess: setLogin,
    })
    const pause = useMutation({ mutationFn: (u: PPPoEUser) => pppoeApi.pause(u.id, !u.disabled), onSuccess: refresh })
    const confirm = useMutation({
        mutationFn: async (a: Ask) => { await (a.what === "renew" ? pppoeApi.renew(a.user.id) : pppoeApi.remove(a.user.id)) },
        onSuccess: (_r, a) => {
            notifySuccess(a.what === "renew" ? `${a.user.name} renewed` : `${a.user.name} deleted`)
            setAsk(null)
            refresh()
        },
    })
    const savePlan = useMutation({
        mutationFn: (v: Parameters<typeof pppoeApi.savePlan>[1]) => pppoeApi.savePlan(plan?.editing?.ID ?? null, v),
        onSuccess: () => { notifySuccess("Plan saved"); setPlan(null); refresh() },
    })
    const switchRouter = useMutation({
        mutationFn: (v: { id: number; on: boolean }) => pppoeApi.switchRouter(v.id, v.on),
        onSuccess: (_r, v) => { notifySuccess(v.on ? "PPPoE is on" : "PPPoE is off"); refresh() },
    })

    const askPlan = plans.find(p => p.ID === ask?.user.packageId)
    const renewFee = cashFee(askPlan, data?.cashFeePercent ?? 0)
    const users = data?.users ?? []
    const routers = data?.routers ?? []
    const shown = users.filter(u => matches(search, u.name, u.username, u.phone, u.address, u.packageName))
    const empty = shown.length ? undefined : users.length ? "Nobody matches your search" : "No PPPoE customers yet"

    const menu = (u: PPPoEUser) => (
        <RowActionsMenu
            onEdit={() => setForm({ editing: u })}
            onDelete={() => setAsk({ user: u, what: "remove" })}
            actions={[
                { label: "Username and password", icon: <KeyIcon />, onClick: () => showLogin.mutate(u) },
                { label: "Renew (paid you directly)", icon: <ArrowsClockwiseIcon />, onClick: () => setAsk({ user: u, what: "renew" }) },
                { label: "Copy payment link", icon: <LinkIcon />, onClick: () => copyNow(payLink(u)) ? notifySuccess("Payment link copied") : notifyError("Couldn't copy the link") },
                { label: u.disabled ? "Resume" : "Pause", icon: u.disabled ? <PlayIcon /> : <PauseIcon />, onClick: () => pause.mutate(u) },
            ]}
        />
    )

    return (
        <div className="flex flex-col gap-5">
            <div>
                <h3 className="text-xl font-semibold">PPPoE</h3>
                <p className="text-sm text-text/50">Monthly lines for homes and offices, each with its own username and password</p>
            </div>

            <div role="tablist" className="flex gap-1 rounded-lg bg-pale p-1 w-full sm:w-fit">
                {([["customers", "Customers"], ["plans", "Plans"], ["routers", "Routers"]] as [Tab, string][]).map(([t, name]) => (
                    <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
                        className={`h-9 flex-1 sm:flex-none px-4 rounded-md text-sm ${tab === t ? "bg-paper font-medium" : "text-text/60"}`}>{name}</button>
                ))}
            </div>

            {data && !routers.some(r => r.enabled) && tab !== "routers" && (
                <p className="rounded-lg bg-orange-400/10 px-4 py-3 text-sm text-orange-400">
                    PPPoE isn't on for any router yet, so nobody can connect.{" "}
                    <button onClick={() => setTab("routers")} className="font-medium underline underline-offset-2">Switch it on</button>
                </p>
            )}

            {tab === "customers" && (
                <>
                    <div className="flex flex-wrap gap-3 justify-between">
                        <SearchField value={search} onChange={setSearch} placeholder="Search customers" />
                        <button onClick={() => plans.length || plansQuery.isLoading ? setForm({ editing: null }) : setTab("plans")} className="h-10 px-4 rounded-lg bg-primary text-paper text-sm flex items-center gap-2">
                            <PlusIcon /> {plans.length || plansQuery.isLoading ? "New customer" : "Add a plan first"}
                        </button>
                    </div>
                    <div className="md:hidden flex flex-col gap-3">
                        {isLoading && <SkeletonList rows={4} />}
                        {!isLoading && empty && <p className="rounded-xl bg-pale px-4 py-10 text-center text-sm text-text/40">{empty}</p>}
                        {shown.map(u => (
                            <div key={u.id} className="rounded-xl bg-pale p-4 flex flex-col gap-3">
                                <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="font-medium truncate">{u.name}</p>
                                        <p className="text-xs text-text/50 truncate">{u.username} · {u.packageName}</p>
                                    </div>
                                    <div className="flex items-center gap-2"><StatusPill {...state(u)} />{menu(u)}</div>
                                </div>
                                <div className="flex justify-between text-sm">
                                    <span className="text-text/60">{expired(u) ? "Expired" : "Paid until"} <span className="text-text">{until(u)}</span></span>
                                    <span className="tabular-nums text-text/60">{usage(u)}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                    <ConsoleTable
                        loading={isLoading}
                        empty={empty}
                        columns={[{ label: "Customer" }, { label: "Username" }, { label: "Plan" }, { label: "Paid until" }, { label: "Data used", right: true }, { label: "Status" }, { label: "" }]}
                    >
                        {shown.map(u => (
                            <tr key={u.id}>
                                <Td>
                                    <p className="font-medium">{u.name}</p>
                                    <p className="text-xs text-text/50">{[u.phone, u.address].filter(Boolean).join(" · ")}</p>
                                </Td>
                                <Td className="font-mono text-xs">{u.username}</Td>
                                <Td>{u.packageName}</Td>
                                <Td className={expired(u) ? "text-orange-400" : ""}>{until(u)}</Td>
                                <Td right>{usage(u)}</Td>
                                <Td><StatusPill {...state(u)} />{u.ip && <p className="mt-1 text-xs text-text/40">{u.ip}</p>}</Td>
                                <Td right>{menu(u)}</Td>
                            </tr>
                        ))}
                    </ConsoleTable>
                </>
            )}

            {tab === "plans" && (
                <>
                    <div className="flex flex-wrap items-center gap-3 justify-between">
                        <p className="text-sm text-text/60">Plans are only for PPPoE. They never show on your WiFi login page.</p>
                        <button onClick={() => setPlan({ editing: null })} className="h-10 px-4 rounded-lg bg-primary text-paper text-sm flex items-center gap-2"><PlusIcon /> New plan</button>
                    </div>
                    <div className="rounded-xl bg-pale divide-y divide-text/[0.06]">
                        {plansQuery.isLoading && <div className="p-4"><SkeletonList rows={3} /></div>}
                        {!plansQuery.isLoading && !plans.length && <p className="px-4 py-10 text-center text-sm text-text/40">No plans yet</p>}
                        {plans.map(p => (
                            <div key={p.ID} className="flex items-center justify-between gap-3 px-4 py-3">
                                <div className="min-w-0">
                                    <p className="font-medium truncate">{p.name}{!p.isActive && <span className="ml-2 text-xs text-text/40">Off</span>}</p>
                                    <p className="text-xs text-text/50">{[p.duration, p.speedLimit, p.dataLimit].filter(Boolean).join(" · ")}</p>
                                </div>
                                <div className="flex items-center gap-4 shrink-0">
                                    <span className="text-sm font-medium tabular-nums">{formatUGX(Number(p.price) || 0)}</span>
                                    <button onClick={() => setPlan({ editing: p })} className="h-9 px-3 rounded-lg bg-text/[0.06] text-sm">Edit</button>
                                </div>
                            </div>
                        ))}
                    </div>
                </>
            )}

            {tab === "routers" && (
                <>
                    <p className="text-sm text-text/60 max-w-2xl">
                        PPPoE runs beside your hotspot on the same ports, so hotspot customers aren't affected. The router must be online to switch it.
                    </p>
                    <div className="rounded-xl bg-pale divide-y divide-text/[0.06]">
                        {isLoading && <div className="p-4"><SkeletonList rows={2} /></div>}
                        {!isLoading && !routers.length && <p className="px-4 py-10 text-center text-sm text-text/40">No routers yet</p>}
                        {routers.map(r => {
                            const busy = switchRouter.isPending && switchRouter.variables?.id === r.id
                            return (
                                <div key={r.id} className="flex items-center justify-between gap-3 px-4 py-3">
                                    <div>
                                        <p className="font-medium">{r.name}</p>
                                        <p className="text-xs text-text/50">{busy ? "Setting up the router…" : r.enabled ? "PPPoE customers can connect" : "PPPoE is off"}</p>
                                    </div>
                                    <Switch checked={r.enabled} disabled={switchRouter.isPending} aria-label={`PPPoE on ${r.name}`} onChange={on => switchRouter.mutate({ id: r.id, on })} />
                                </div>
                            )
                        })}
                    </div>
                </>
            )}

            <CustomerForm
                open={form !== null}
                editing={form?.editing ?? null}
                plans={plans}
                cashFeePercent={data?.cashFeePercent ?? 0}
                onClose={() => setForm(null)}
                onSaved={(user, password) => {
                    setForm(null)
                    refresh()
                    if (password) setLogin({ user, password })
                    else notifySuccess("Changes saved")
                }}
            />
            <LoginModal user={login?.user ?? null} password={login?.password ?? ""} onClose={() => setLogin(null)} />
            <PackageFormModal
                pppoe
                open={plan !== null}
                onClose={() => setPlan(null)}
                initialValue={plan?.editing}
                submitting={savePlan.isPending}
                onSubmit={v => savePlan.mutate(v)}
            />
            <Modal
                open={ask !== null}
                onClose={() => setAsk(null)}
                actions={
                    <>
                        <button onClick={() => setAsk(null)} className={plain}>Cancel</button>
                        <button onClick={() => ask && confirm.mutate(ask)} disabled={confirm.isPending} className={`h-11 px-5 rounded-lg text-paper disabled:opacity-50 ${ask?.what === "remove" ? "bg-danger" : "bg-primary"}`}>
                            {confirm.isPending ? "Saving…" : ask?.what === "remove" ? "Delete customer" : "Renew"}
                        </button>
                    </>
                }
            >
                {ask && (
                    <>
                        <h3 className="text-lg font-semibold mb-2">{ask.what === "remove" ? "Delete" : "Renew"} {ask.user.name}?</h3>
                        <p className="text-sm text-text/60">
                            {ask.what === "remove"
                                ? "Disconnects them now, and their payment link stops working. This can't be undone."
                                : `Adds one more period of ${ask.user.packageName} on top of any time left, and restarts their data. Use this when they've paid you directly.`}
                        </p>
                        {ask.what === "renew" && renewFee > 0 && (
                            <p className="mt-2 text-sm text-text/60">A fee of <span className="font-medium text-text">{formatUGX(renewFee)}</span> ({data?.cashFeePercent}%) is taken from your wallet.</p>
                        )}
                    </>
                )}
            </Modal>
        </div>
    )
}

export default PPPoE
