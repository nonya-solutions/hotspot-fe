import { useEffect, useMemo, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { SkeletonForm } from "../../components/Skeleton"
import PolicyInput from "../../components/PolicyInput"
import { platformApi, platformKeys, type PolicyDefinition } from "../../api/platform"
import { notifyError, notifySuccess } from "../../utils/notify"

const GROUPS: Record<string, { title: string; caption: string }> = {
    revenue: { title: "Revenue", caption: "What the platform earns from every tenant" },
    payouts: { title: "Payouts", caption: "What tenants pay to withdraw, and who approves it" },
    tenants: { title: "Tenants", caption: "Who can join the platform, and what owners may do" },
    contact: { title: "Contact", caption: "Shown on the sign-in help form; support requests are answered from here" },
    legal: { title: "Legal", caption: "Used on the Terms of Service and Privacy Policy pages" },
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

    useEffect(() => {
        if (data) setDraft(data.values)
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
                                </div>
                                <PolicyInput def={def} value={draft[def.key] ?? ""} onChange={v => setDraft(d => ({ ...d, [def.key]: v }))} />
                            </div>
                        ))}
                    </div>
                </section>
            ))}
        </div>
    )
}

export default Policy
