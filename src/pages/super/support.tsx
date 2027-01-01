import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { CheckCircleIcon, EnvelopeSimpleIcon, LifebuoyIcon, PhoneIcon, UserCircleIcon } from "@phosphor-icons/react"
import { formatPhoneNumber } from "react-phone-number-input"
import OpenConsole from "../../components/OpenConsole"
import Person from "../../components/Person"
import SearchField from "../../components/SearchField"
import { RequestsSkeleton } from "../../components/PageSkeletons"
import { platformApi, platformKeys, type SupportRequest } from "../../api/platform"
import { notifySuccess, pretty } from "../../utils/notify"
import { matches } from "../../utils/search"

const FILTERS = [
    { value: "open", label: "Open" },
    { value: "resolved", label: "Resolved" },
    { value: "", label: "All" },
]

const TOPIC: Record<string, string> = { password_reset: "Password reset", other: "Help request" }

const replyLink = (r: SupportRequest) => {
    const subject = encodeURIComponent(r.topic === "password_reset" ? "Your NonyFi password reset" : "Your NonyFi support request")
    const body = encodeURIComponent(`Hi ${r.name || "there"},\n\n`)
    return `mailto:${r.email}?subject=${subject}&body=${body}`
}

const RequestCard = ({ r }: { r: SupportRequest }) => {
    const qc = useQueryClient()
    const [note, setNote] = useState(r.note)
    const update = useMutation({
        mutationFn: (body: { status?: "open" | "resolved"; note?: string }) => platformApi.updateSupportRequest(r.id, body),
        onSuccess: (_, body) => {
            notifySuccess(pretty(body.status === "resolved" ? "Marked as resolved" : body.status === "open" ? "Reopened" : "Note saved"))
            qc.invalidateQueries({ queryKey: ["platform"] })
        },
    })
    const resolved = r.status === "resolved"

    return (
        <div className={`rounded-xl p-4 sm:p-5 flex flex-col gap-4 ${resolved ? "opacity-80 bg-pale" : "bg-pale"}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-lg bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">{TOPIC[r.topic] ?? r.topic}</span>
                        <span className={`rounded-lg px-2.5 py-0.5 text-xs font-medium ${resolved ? "bg-text/10 text-text/60" : "bg-orange-400/10 text-orange-400"}`}>
                            {resolved ? "Resolved" : "Open"}
                        </span>
                        <span className="text-xs text-text/40">{new Date(r.createdAt).toLocaleString()}</span>
                    </div>
                    <div className="mt-3"><Person name={r.name || r.accountName || r.email} photo={r.accountPhoto} sub={r.name || r.accountName ? r.email : undefined} /></div>
                </div>
                <div className="flex flex-wrap gap-2">
                    {r.accountId && r.accountRole !== "super-admin" && <OpenConsole userId={r.accountId} />}
                    <a href={replyLink(r)} className="h-9 px-3 rounded-lg flex items-center gap-2 text-sm hover:bg-pale bg-text/[0.04]">
                        <EnvelopeSimpleIcon size={15} /> Reply
                    </a>
                    {r.phone && (
                        <a href={`tel:${r.phone}`} className="h-9 px-3 rounded-lg flex items-center gap-2 text-sm hover:bg-pale bg-text/[0.04]">
                            <PhoneIcon size={15} /> {formatPhoneNumber(r.phone) || r.phone}
                        </a>
                    )}
                    <button
                        type="button"
                        disabled={update.isPending}
                        onClick={() => update.mutate({ status: resolved ? "open" : "resolved" })}
                        className={`h-9 px-3 rounded-lg flex items-center gap-2 text-sm font-medium disabled:opacity-50 ${resolved ? "hover:bg-pale bg-text/[0.04]" : "bg-primary text-white"}`}
                    >
                        <CheckCircleIcon size={15} weight="fill" /> {update.isPending && update.variables?.status ? "Saving…" : resolved ? "Reopen" : "Mark resolved"}
                    </button>
                </div>
            </div>

            {r.message && <p className="whitespace-pre-wrap rounded-lg bg-pale px-4 py-3 text-sm text-text/80">{r.message}</p>}

            <div className="flex items-center gap-2 text-xs">
                <UserCircleIcon size={16} className={r.accountId ? "text-primary" : "text-text/40"} />
                {r.accountId ? (
                    <span className="text-text/70">
                        Matches account <strong className="text-text">{r.accountName || r.email}</strong> ({r.accountRole === "super-admin" ? "super admin" : r.accountRole || "operator"}, #{r.accountId})
                    </span>
                ) : (
                    <span className="text-text/50">No account uses this email. It may be a typo, or they signed up with another address.</span>
                )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
                <input
                    value={note}
                    onChange={e => setNote(e.target.value)}
                    placeholder="Internal note: how was this handled?"
                    className="h-10 flex-1 rounded-lg bg-field px-3 text-sm outline-none"
                />
                <button
                    type="button"
                    disabled={note === r.note || update.isPending}
                    onClick={() => update.mutate({ note })}
                    className="h-10 px-4 rounded-lg text-sm disabled:opacity-40 hover:bg-pale bg-text/[0.04]"
                >
                    {update.isPending && update.variables?.note !== undefined ? "Saving…" : "Save note"}
                </button>
            </div>
        </div>
    )
}

/** Help requests sent from outside the app, e.g. "Forgot password?". */
const Support = () => {
    const [status, setStatus] = useState("open")
    const [search, setSearch] = useState("")
    const { data, isLoading } = useQuery({
        queryKey: platformKeys.support(status),
        queryFn: () => platformApi.supportRequests(status),
        refetchInterval: 60_000,
    })
    const rows = (data ?? []).filter(r => matches(search, r.name, r.email, r.phone, r.accountName, r.message, r.note, TOPIC[r.topic]))

    return (
        <div className="flex flex-col gap-6 max-w-4xl">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h3 className="text-xl font-semibold">Support requests</h3>
                    <p className="text-sm text-text/40">Sent from the sign-in page, for example when someone forgets their password</p>
                </div>
                <SearchField value={search} onChange={setSearch} placeholder="Search name, email or message" />
            </div>

            <div className="flex flex-wrap gap-2">
                {FILTERS.map(f => (
                    <button
                        key={f.value}
                        onClick={() => setStatus(f.value)}
                        className={`h-9 px-3 rounded-lg text-sm ${status === f.value ? "bg-primary/10 text-primary" : "text-text/70 hover:bg-pale bg-text/[0.04]"}`}
                    >
                        {f.label}
                    </button>
                ))}
            </div>

            {isLoading && <RequestsSkeleton />}
            {!isLoading && rows.length === 0 && (
                <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-text/15 py-14 text-center text-sm text-text/50">
                    <LifebuoyIcon size={28} className="text-text/30" />
                    {search.trim() ? "No requests match that search." : status === "open" ? "No open requests. All caught up." : "Nothing here."}
                </div>
            )}
            <div className="flex flex-col gap-3">
                {rows.map(r => <RequestCard key={`${r.id}-${r.status}-${r.note}`} r={r} />)}
            </div>
        </div>
    )
}

export default Support
