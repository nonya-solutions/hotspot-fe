import { useState } from "react"
import { Link } from "react-router"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import Dropdown from "../../components/Dropdown"
import { MessagesSkeleton } from "../../components/PageSkeletons"
import { platformApi, platformKeys } from "../../api/platform"
import { notifyError, notifySuccess } from "../../utils/notify"

/** What a choice can't do right now, given what is set up ("" = fine). */
const problem = (choice: string, sending: { sms: boolean; email: boolean }) => {
    const { sms, email } = sending
    if (choice === "off" || (sms && email)) return ""
    if (choice === "sms" || choice === "on") return sms ? "" : "Texting isn't set up, so nothing will be sent."
    if (choice === "email") return email ? "" : "Email isn't set up, so nothing will be sent."
    if (choice === "sms_first" || choice === "email_first" || choice === "both") {
        if (!sms && !email) return "Neither texting nor email is set up, so nothing will be sent."
        return sms ? "Email isn't set up, so only texts will be sent." : "Texting isn't set up, so only emails will be sent."
    }
    return ""
}

const Channel = ({ name, ready, to, action }: { name: string; ready: boolean; to: string; action: string }) => (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-pale p-4">
        <div>
            <p className="font-medium">{name}</p>
            <p className={`text-xs ${ready ? "text-primary" : "text-orange-400"}`}>{ready ? "Set up" : "Not set up"}</p>
        </div>
        <Link to={to} className="text-sm text-primary">{action}</Link>
    </div>
)

/** How each kind of message goes out: by text, by email or both. */
const Messages = () => {
    const qc = useQueryClient()
    const { data, isLoading, isError, error } = useQuery({ queryKey: platformKeys.serverSettings, queryFn: platformApi.serverSettings })
    const [draft, setDraft] = useState<Record<string, string>>({})
    const dirty = Object.keys(draft).length > 0
    const items = (data?.settings ?? []).filter(s => s.group === "messages")

    const save = useMutation({
        mutationFn: () => platformApi.saveServerSettings(draft),
        onSuccess: () => {
            notifySuccess("Message delivery saved")
            setDraft({})
            qc.invalidateQueries({ queryKey: platformKeys.serverSettings })
        },
        onError: (e: Error) => notifyError(e.message),
    })

    const edit = (key: string, saved: string, value: string) =>
        setDraft(d => {
            const next = { ...d }
            if (value === saved) delete next[key]
            else next[key] = value
            return next
        })

    return (
        <div className="flex flex-col gap-6 max-w-3xl">
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                    <h3 className="text-xl font-semibold">Message delivery</h3>
                    <p className="text-sm text-text/40">Choose how each message is sent. Changes apply as soon as you save.</p>
                </div>
                <div className="flex gap-2">
                    <button onClick={() => setDraft({})} disabled={!dirty || save.isPending} className="h-10 px-4 rounded-lg text-sm disabled:opacity-40 bg-text/[0.04]">Discard</button>
                    <button onClick={() => save.mutate()} disabled={!dirty || save.isPending} className="h-10 px-4 rounded-lg bg-primary text-paper text-sm disabled:opacity-40">
                        {save.isPending ? "Saving…" : "Save changes"}
                    </button>
                </div>
            </div>

            {isLoading && <MessagesSkeleton />}
            {isError && <p className="rounded-lg bg-danger/10 px-4 py-3 text-sm text-danger">{(error as Error).message}</p>}

            {data && (
                <>
                    <div className="grid gap-3 sm:grid-cols-2">
                        <Channel name="Texts" ready={data.sending.sms} to="/super/sms" action="SMS providers" />
                        <Channel name="Email" ready={data.sending.email} to="/super/settings" action="Email settings" />
                    </div>
                    <section className="rounded-xl bg-pale divide-y divide-text/5">
                        {items.map(s => {
                            const value = draft[s.key] ?? s.value
                            const warning = problem(value, data.sending)
                            return (
                                <div key={s.key} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-4">
                                    <div className="min-w-0">
                                        <p className="text-sm font-medium">
                                            {s.label}
                                            {s.key in draft && <span className="ml-2 text-xs text-primary">edited</span>}
                                        </p>
                                        <p className="text-xs text-text/50 max-w-md">{s.description}</p>
                                        {warning && <p className="mt-1 text-xs text-orange-400">{warning}</p>}
                                    </div>
                                    <div className="w-full sm:w-64 shrink-0">
                                        <Dropdown value={value} options={s.options ?? []} onChange={v => edit(s.key, s.value, v)} />
                                    </div>
                                </div>
                            )
                        })}
                    </section>
                    <p className="text-sm text-text/50">
                        Check that texts and emails arrive on the <Link to="/super/testing" className="text-primary">Testing</Link> page.
                    </p>
                </>
            )}
        </div>
    )
}

export default Messages
