import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import Dropdown from "../../components/Dropdown"
import SecretKey from "../../components/SecretKey"
import Modal from "../../components/Modal"
import { SkeletonForm } from "../../components/Skeleton"
import { platformApi, platformKeys, type ServerSetting } from "../../api/platform"
import { notifyError, notifySuccess } from "../../utils/notify"
import { masked, noFill } from "../../utils/noFill"

const GROUPS: Record<string, { title: string; caption: string }> = {
    payments: { title: "Payments", caption: "Choose the gateway first, then enter its keys" },
    email: { title: "Email", caption: "Who the platform's emails come from" },
    storage: { title: "File storage (Amazon S3)", caption: "Where profile photos are kept. Check it on the Testing page after saving" },
    backup: { title: "Database backup", caption: "Emailed as a zip file. Send one now from the Testing page" },
    links: { title: "Links", caption: "Public addresses" },
    hotspot: { title: "Hotspot", caption: "What routers are set up with" },
}

/**
 * Server settings that used to need an env file edit and a deploy. Only
 * edited fields are sent; null puts back the server's own value. Secrets
 * are write-only.
 */
const ServerSettings = () => {
    const qc = useQueryClient()
    const { data, isLoading, isError, error } = useQuery({ queryKey: platformKeys.serverSettings, queryFn: platformApi.serverSettings })
    const [draft, setDraft] = useState<Record<string, string | null>>({})
    const [confirmLive, setConfirmLive] = useState(false)

    const dirty = Object.keys(draft).length > 0
    const save = useMutation({
        mutationFn: () => platformApi.saveServerSettings(draft),
        onSuccess: () => {
            notifySuccess("Settings saved")
            setDraft({})
            qc.invalidateQueries({ queryKey: ["platform"] })
        },
        onError: (e: Error) => notifyError(e.message),
        onSettled: () => setConfirmLive(false),
    })

    const edit = (s: ServerSetting, value: string | null) =>
        setDraft(d => {
            const next = { ...d }
            // Back to what is saved: nothing to send.
            if (value === "" ? (s.type === "secret" || s.value === "") : value !== null && s.type !== "secret" && value === s.value) delete next[s.key]
            else next[s.key] = value
            // Another gateway: drop what was typed for the last one.
            if (s.key === "PAYMENT_PROVIDER") for (const o of data?.settings ?? []) if (o.gateway) delete next[o.key]
            return next
        })

    // What each setting would be after saving.
    const settings = data?.settings ?? []
    const current = (s?: ServerSetting) => (s && draft[s.key]) ?? s?.value ?? ""
    const gateway = current(settings.find(s => s.key === "PAYMENT_PROVIDER")) || "pawapay"
    const modeSetting = settings.find(s => s.gateway === gateway && s.type === "select")
    const isLive = (v: string) => ["live", "production", "prod"].includes(v.toLowerCase())
    const live = isLive(current(modeSetting))
    // Message delivery has its own page. Only the chosen gateway's settings, and only its sandbox or live keys.
    const shown = settings.filter(s => s.group !== "messages" && (!s.gateway || (s.gateway === gateway && (!s.mode || (s.mode === "live") === live))))

    const goingLive = live && (!!modeSetting && modeSetting.key in draft || "PAYMENT_PROVIDER" in draft)
    const submit = () => goingLive ? setConfirmLive(true) : save.mutate()

    const groups = shown.reduce<Record<string, ServerSetting[]>>((acc, s) => {
        ;(acc[s.group] ??= []).push(s)
        return acc
    }, {})

    return (
        <div className="flex flex-col gap-6 max-w-3xl">
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                    <h3 className="text-xl font-semibold">Server settings</h3>
                    <p className="text-sm text-text/40">Changes apply as soon as you save, with no deploy</p>
                </div>
                <div className="flex gap-2">
                    <button onClick={() => setDraft({})} disabled={!dirty || save.isPending} className="h-10 px-4 rounded-lg text-sm disabled:opacity-40 bg-text/[0.04]">
                        Discard
                    </button>
                    <button onClick={submit} disabled={!dirty || save.isPending} className="h-10 px-4 rounded-lg bg-primary text-paper text-sm disabled:opacity-40">
                        {save.isPending ? "Saving…" : "Save changes"}
                    </button>
                </div>
            </div>

            {isLoading && <SkeletonForm fields={6} />}
            {isError && <p className="rounded-lg bg-danger/10 px-4 py-3 text-sm text-danger">{(error as Error).message}</p>}
            {data && (
                <p className={`rounded-lg px-4 py-3 text-sm ${data.payments.ok ? "bg-primary/10 text-primary" : "bg-orange-400/10 text-orange-400"}`}>
                    {data.payments.message}
                </p>
            )}

            {Object.entries(groups).map(([group, items]) => (
                <section key={group} className="rounded-xl bg-pale">
                    <div className="px-4 py-3">
                        <p className="font-medium">{GROUPS[group]?.title ?? group}</p>
                        <p className="text-xs text-text/40">{GROUPS[group]?.caption}</p>
                    </div>
                    <div className="divide-y divide-text/5">
                        {items.map(s => {
                            const edited = s.key in draft
                            const reverting = draft[s.key] === null
                            const value = edited ? draft[s.key] ?? "" : s.type === "secret" ? "" : s.value
                            return (
                                <div key={s.key} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-4">
                                    <div className="min-w-0">
                                        <p className="text-sm font-medium">
                                            {s.label}
                                            {edited && <span className="ml-2 text-xs text-primary">{reverting ? "will use the server's" : "edited"}</span>}
                                        </p>
                                        {s.description && <p className="text-xs text-text/50 max-w-md">{s.description}</p>}
                                        {s.source === "console" && !edited && (
                                            <button onClick={() => edit(s, null)} className="mt-1 text-xs text-text/50 hover:text-text">
                                                Use the server's own value
                                            </button>
                                        )}
                                    </div>
                                    <div className="w-full sm:w-72 shrink-0">
                                        {s.type === "select" ? (
                                            <Dropdown value={value} placeholder="Not set" options={s.options ?? []} onChange={v => edit(s, v)} />
                                        ) : (
                                            <input
                                                type={s.type === "email" ? "email" : "text"}
                                                inputMode={s.type === "number" ? "numeric" : undefined}
                                                autoComplete="off"
                                                spellCheck={false}
                                                {...(s.type === "secret" ? noFill : {})}
                                                aria-label={s.label}
                                                className={`bg-field rounded-lg h-11 w-full px-3 text-sm outline-none focus:ring-2 focus:ring-primary/30 ${s.type === "secret" ? masked : ""}`}
                                                value={value}
                                                placeholder={reverting ? "The server's value" : s.type === "secret" && s.set ? `Saved (${s.value}). Type to replace` : s.default || "Not set"}
                                                onChange={e => edit(s, e.target.value)}
                                            />
                                        )}
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                </section>
            ))}

            <SecretKey />

            <Modal
                open={confirmLive}
                onClose={save.isPending ? undefined : () => setConfirmLive(false)}
                actions={
                    <>
                        <button onClick={() => setConfirmLive(false)} disabled={save.isPending} className="bg-pale px-4 h-10 rounded-lg">Cancel</button>
                        <button onClick={() => save.mutate()} disabled={save.isPending} className="bg-primary text-paper px-4 h-10 rounded-lg disabled:opacity-40">
                            {save.isPending ? "Switching…" : "Go live"}
                        </button>
                    </>
                }
            >
                <p className="font-semibold">Take real money from now on?</p>
                <p className="text-sm text-text/60">Customers will be charged for real. Test balances left in tenants' wallets could be withdrawn as real money, so clear them first.</p>
            </Modal>
        </div>
    )
}

export default ServerSettings
