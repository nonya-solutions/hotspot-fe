import { useEffect, useMemo, useRef, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link } from "react-router"
import { SkeletonForm } from "../../components/Skeleton"
import PolicyInput from "../../components/PolicyInput"
import { formatUGX } from "../../components/core"
import { platformApi, platformKeys, type PolicyDefinition } from "../../api/platform"
import { notifyError, notifySuccess } from "../../utils/notify"

const GROUPS: Record<string, { title: string; caption: string }> = {
    revenue: { title: "Revenue", caption: "What the platform earns from every tenant" },
    payouts: { title: "Payouts", caption: "What tenants pay to withdraw, and who approves it" },
    tenants: { title: "Tenants", caption: "Who can join the platform, and what owners may do" },
    pppoe: { title: "PPPoE", caption: "Monthly home and office lines. Approve tenants one by one from the Tenants page" },
    portal: { title: "Login page", caption: "Free access on the hotspot login page. Switch it on tenant by tenant from the Tenants page" },
    contact: { title: "Contact", caption: "Shown on the sign-in help form; support requests are answered from here" },
    legal: { title: "Legal", caption: "Used on the Terms of Service and Privacy Policy pages" },
}

/** What the main SMS provider charges the platform, against the rate being set. */
const SmsMargin = ({ rate }: { rate: number }) => {
    const { data, isLoading } = useQuery({ queryKey: platformKeys.sms, queryFn: platformApi.sms, staleTime: 60_000 })
    if (isLoading) return <p className="mt-1 text-xs text-text/40">Checking your SMS provider's price…</p>
    const p = data?.providers.find(x => x.name === data.sending)
    const cost = p?.account?.costPerSms ?? 0
    const link = <Link to="/super/sms" className="text-primary">SMS settings</Link>
    if (data?.source === "off") return <p className="mt-1 text-xs text-orange-400">No texts are being sent. Set up a provider in {link}.</p>
    if (!cost) return <p className="mt-1 text-xs text-text/50">{p?.label ?? "Your SMS provider"} doesn't report its price here. See {link}.</p>
    const margin = rate - cost
    const down = Object.entries(p?.account?.networks ?? {}).filter(([, s]) => s !== "up").map(([n]) => n.toUpperCase())
    return (
        <div className="mt-1 flex flex-col gap-0.5 text-xs">
            <p className={margin < 0 ? "text-danger" : "text-primary"}>
                {p?.label} charges you {formatUGX(cost)}. {margin < 0
                    ? `You lose ${formatUGX(-margin)} on every SMS.`
                    : margin === 0 ? "You make nothing on each SMS." : `You make ${formatUGX(margin)} on every SMS.`}
            </p>
            {down.length > 0 && <p className="text-orange-400">{down.join(" and ")} texts are down right now</p>}
        </div>
    )
}

/**
 * Global platform policy. These are the crucial numbers - commission,
 * SMS rate, payout fees - and only a super admin can change them.
 * Individual tenants can be given different values from the Tenants page.
 */
const Policy = () => {
    const qc = useQueryClient()
    const { data, isLoading } = useQuery({ queryKey: platformKeys.policy, queryFn: platformApi.policy })
    const [draft, setDraft] = useState<Record<string, string>>({})

    // Fresh values from the server replace the draft, except fields being
    // edited (a switch saving on its own must not wipe them).
    const seen = useRef<Record<string, string> | null>(null)
    useEffect(() => {
        if (!data) return
        const prev = seen.current
        seen.current = data.values
        setDraft(d => {
            const out = { ...data.values }
            if (prev) for (const [k, v] of Object.entries(d)) if ((prev[k] ?? "") !== v) out[k] = v
            return out
        })
    }, [data])

    const changed = useMemo(() => {
        if (!data) return {}
        return Object.fromEntries(Object.entries(draft).filter(([k, v]) => (data.values[k] ?? "") !== v))
    }, [draft, data])
    const dirty = Object.keys(changed).length > 0

    const save = useMutation({
        mutationFn: () => platformApi.savePolicy(changed),
        onSuccess: () => {
            notifySuccess("Platform policy saved")
            qc.invalidateQueries({ queryKey: ["platform"] })
        },
        onError: (e: Error) => notifyError(e.message),
    })

    // On/off settings take effect the moment they are switched: a switch
    // that only "looks" off until Save is easy to leave unsaved.
    const toggle = useMutation({
        mutationFn: ({ key, value }: { key: string; value: string }) => platformApi.savePolicy({ [key]: value }),
        onMutate: ({ key, value }) => setDraft(d => ({ ...d, [key]: value })),
        onSuccess: (_, { key, value }) => {
            const label = data?.catalogue.find(d => d.key === key)?.label ?? "Setting"
            notifySuccess(`${label}: ${value === "true" ? "on" : "off"}`)
            qc.setQueryData<typeof data>(platformKeys.policy, old => old && { ...old, values: { ...old.values, [key]: value } })
            qc.invalidateQueries({ queryKey: ["platform"] })
        },
        onError: (e: Error, { key }) => {
            setDraft(d => ({ ...d, [key]: data?.values[key] ?? "" }))
            notifyError(e.message)
        },
    })


    const groups = (data?.catalogue ?? []).reduce<Record<string, PolicyDefinition[]>>((acc, d) => {
        ;(acc[d.group] ??= []).push(d)
        return acc
    }, {})

    return (
        <div className="flex flex-col gap-6 max-w-3xl">
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                    <h3 className="text-xl font-semibold">Platform policy</h3>
                    <p className="text-sm text-text/40">Applies to every tenant unless they have an override</p>
                </div>
                <div className="flex gap-2">
                    <button
                        onClick={() => data && setDraft(data.values)}
                        disabled={!dirty || save.isPending}
                        className="h-10 px-4 rounded-lg text-sm disabled:opacity-40 bg-text/[0.04]"
                    >
                        Discard
                    </button>
                    <button
                        onClick={() => save.mutate()}
                        disabled={!dirty || save.isPending}
                        className="h-10 px-4 rounded-lg bg-primary text-paper text-sm disabled:opacity-40"
                    >
                        {save.isPending ? "Saving…" : "Save changes"}
                    </button>
                </div>
            </div>

            {isLoading && <SkeletonForm fields={6} />}

            {Object.entries(groups).map(([group, defs]) => (
                <section key={group} className="rounded-xl bg-pale">
                    <div className="px-4 py-3">
                        <p className="font-medium">{GROUPS[group]?.title ?? group}</p>
                        <p className="text-xs text-text/40">{GROUPS[group]?.caption}</p>
                    </div>
                    <div className="divide-y divide-text/5">
                        {defs.map(def => (
                            <div key={def.key} className={def.type === "bands" ? "flex flex-col gap-3 px-4 py-4" : "flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-4"}>
                                <div className="min-w-0">
                                    <p className="text-sm font-medium">
                                        {def.label}
                                        {changed[def.key] !== undefined && <span className="ml-2 text-xs text-primary">edited</span>}
                                    </p>
                                    <p className="text-xs text-text/50 max-w-md">{def.description}</p>
                                    {def.key === "sms.ratePerMessage" && <SmsMargin rate={Number(draft[def.key] || 0)} />}
                                </div>
                                <PolicyInput
                                    def={def}
                                    value={draft[def.key] ?? ""}
                                    disabled={def.type === "boolean" && toggle.isPending && toggle.variables?.key === def.key}
                                    onChange={v => def.type === "boolean" ? toggle.mutate({ key: def.key, value: v }) : setDraft(d => ({ ...d, [def.key]: v }))}
                                />
                            </div>
                        ))}
                    </div>
                </section>
            ))}
        </div>
    )
}

export default Policy
