import { useEffect, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { MagnifyingGlassIcon } from "@phosphor-icons/react"
import Avatar from "../../components/Avatar"
import Modal from "../../components/Modal"
import ConsoleTable, { Td } from "../../components/ConsoleTable"
import OpenConsole from "../../components/OpenConsole"
import Person from "../../components/Person"
import { SkeletonCards, TenantSkeleton } from "../../components/PageSkeletons"
import PolicyInput from "../../components/PolicyInput"
import Switch from "../../components/Switch"
import { formatUGX } from "../../components/core"
import { formatPolicyValue, platformApi, platformKeys, type PolicyDefinition, type Tenant, type TenantDetail } from "../../api/platform"
import { notifyError, notifySuccess } from "../../utils/notify"
import { photoUrl } from "../../utils/photo"

const useDebounced = (v: string, ms = 300) => {
    const [d, setD] = useState(v)
    useEffect(() => {
        const t = setTimeout(() => setD(v), ms)
        return () => clearTimeout(t)
    }, [v, ms])
    return d
}

const Pill = ({ suspended }: { suspended: boolean }) => (
    <span
        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-0.5 text-xs font-medium ${suspended ? "bg-danger/10 text-danger" : "bg-primary/10 text-primary"}`}
    >
        <span className={`h-1.5 w-1.5 rounded-full ${suspended ? "bg-danger" : "bg-primary"}`} />
        {suspended ? "Suspended" : "Active"}
    </span>
)

/** What the platform takes: Mobile Money sales and vouchers differ. */
const rates = (t: Tenant) =>
    t.voucherFeePercent === undefined ? `${t.commissionPercent}%` : `MM ${t.commissionPercent}% · vouchers ${t.voucherFeePercent}%`

/* ---------- Free access ---------- */

const FREE = "portal.freeAccess"

/** Free access on one tenant's login page. The switch takes effect at once;
 *  how long and how fast are saved with the button. */
const FreeAccess = ({ tenant, defs }: { tenant: TenantDetail; defs: PolicyDefinition[] }) => {
    const qc = useQueryClient()
    const [draft, setDraft] = useState<Record<string, string>>({})
    const save = useMutation({
        mutationFn: (values: Record<string, string>) => platformApi.saveTenantPolicy(tenant.id, values),
        onSuccess: (_, values) => {
            notifySuccess(values[FREE] === undefined ? "Free access saved" : `Free access ${values[FREE] === "true" ? "on" : "off"} for ${tenant.name || tenant.email}`)
            if (values[FREE] === undefined) setDraft({})
            return qc.invalidateQueries({ queryKey: platformKeys.tenant(tenant.id) })
        },
        onError: (e: Error) => notifyError(e.message),
    })

    // While saving, show the choice just made.
    const on = ((save.isPending && save.variables?.[FREE]) || (tenant.freeAccessOff ? "false" : tenant.effective[FREE])) === "true"
    const limits = defs.filter(d => d.tenantOnly && d.key !== FREE)
    const changed = Object.fromEntries(Object.entries(draft).filter(([k, v]) => (tenant.effective[k] ?? "") !== v))
    const dirty = Object.keys(changed).length > 0

    return (
        <section className="rounded-xl bg-pale">
            <div className="flex items-center justify-between gap-4 px-4 py-3">
                <div>
                    <p className="font-medium text-sm">Free access</p>
                    <p className="text-xs text-text/50">A choice on this tenant's login page: one tap connects, no payment. The same person can use it again. Turning it off disconnects everyone on it. The owner can turn it off, but only you can turn it on.</p>
                    {!on && tenant.freeAccessOff && <p className="mt-1 text-xs text-danger">The owner turned this off.</p>}
                </div>
                <Switch checked={on} disabled={save.isPending} onChange={v => save.mutate({ [FREE]: String(v) })} aria-label="Free access" />
            </div>
            {on && (
                <>
                    <div className="divide-y divide-text/5">
                        {limits.map(def => (
                            <div key={def.key} className="flex flex-col gap-2 px-4 py-3">
                                <div>
                                    <p className="text-sm">{def.label}</p>
                                    <p className="text-xs text-text/50">{def.description}</p>
                                </div>
                                <PolicyInput def={def} value={draft[def.key] ?? tenant.effective[def.key] ?? ""} disabled={save.isPending} onChange={v => setDraft(d => ({ ...d, [def.key]: v }))} />
                            </div>
                        ))}
                    </div>
                    {dirty && (
                        <div className="flex justify-end gap-2 px-4 pb-3">
                            <button onClick={() => setDraft({})} disabled={save.isPending} className="h-9 px-3 rounded-lg text-sm disabled:opacity-40 bg-text/[0.04]">Discard</button>
                            <button onClick={() => save.mutate(changed)} disabled={save.isPending} className="h-9 px-3 rounded-lg bg-primary text-paper text-sm disabled:opacity-40">
                                {save.isPending ? "Saving…" : "Save"}
                            </button>
                        </div>
                    )}
                </>
            )}
        </section>
    )
}

/* ---------- Tenant drawer ---------- */

const TenantDrawer = ({ id, onClose }: { id: number; onClose: () => void }) => {
    const qc = useQueryClient()
    const tenant = useQuery({ queryKey: platformKeys.tenant(id), queryFn: () => platformApi.tenant(id) })
    const policy = useQuery({ queryKey: platformKeys.policy, queryFn: platformApi.policy })
    const [draft, setDraft] = useState<Record<string, string | null>>({})
    const [confirmSuspend, setConfirmSuspend] = useState(false)

    useEffect(() => setDraft({}), [id])

    const refresh = () => qc.invalidateQueries({ queryKey: ["platform"] })

    const suspend = useMutation({
        mutationFn: (s: boolean) => platformApi.setSuspended(id, s),
        onSuccess: (_, s) => {
            notifySuccess(s ? "Tenant suspended" : "Tenant reinstated")
            setConfirmSuspend(false)
            refresh()
        },
        onError: (e: Error) => notifyError(e.message),
    })

    const saveOverrides = useMutation({
        mutationFn: () => platformApi.saveTenantPolicy(id, draft),
        onSuccess: () => {
            notifySuccess("Tenant policy saved")
            setDraft({})
            refresh()
        },
        onError: (e: Error) => notifyError(e.message),
    })

    const t = tenant.data
    const overridable = (policy.data?.catalogue ?? []).filter(d => d.overridable && !d.tenantOnly)
    const dirty = Object.keys(draft).length > 0

    return (
        <div className="flex flex-col gap-5 p-1">
            {!t ? (
                <TenantSkeleton />
            ) : (
                <>
                    <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-4 min-w-0">
                            <Avatar variant="lg" name={t.name} src={photoUrl(t.photo)} />
                            <div className="min-w-0">
                                <h3 className="text-lg font-semibold truncate">{t.name || t.email}</h3>
                                <p className="text-sm text-text/50 truncate">{t.email}</p>
                                {t.phone && <p className="text-sm text-text/50">{t.phone}</p>}
                                <p className="text-xs text-text/40 mt-1">Joined {new Date(t.createdAt).toLocaleDateString()}</p>
                            </div>
                        </div>
                        <Pill suspended={t.suspended} />
                    </div>

                    {!t.suspended && <OpenConsole userId={t.id} large />}

                    <div className="grid grid-cols-2 gap-2 text-sm">
                        {[
                            ["Gross sales", formatUGX(t.grossSales)],
                            [`Commission (${rates(t)})`, formatUGX(t.commission)],
                            ["Wallet balance", formatUGX(t.balance)],
                            ["Routers", `${t.onlineRouters} / ${t.routers} online`],
                        ].map(([k, v]) => (
                            <div key={k} className="rounded-lg bg-text/[0.05] px-3 py-2">
                                <p className="text-xs text-text/50">{k}</p>
                                <p className="font-medium">{v}</p>
                            </div>
                        ))}
                    </div>

                    {/* A server without per-tenant settings yet sends none marked. */}
                    {policy.data?.catalogue.some(d => d.tenantOnly) && <FreeAccess key={t.id} tenant={t} defs={policy.data.catalogue} />}

                    <section className="rounded-xl bg-pale">
                        <div className="px-4 py-3 flex items-center justify-between gap-2">
                            <div>
                                <p className="font-medium text-sm">Policy for this tenant</p>
                                <p className="text-xs text-text/40">Overrides replace the platform value for this tenant only</p>
                            </div>
                        </div>
                        <div className="divide-y divide-text/5">
                            {overridable.map(def => {
                                const pending = def.key in draft
                                const stored = t.overrides[def.key]
                                const hasOverride = pending ? draft[def.key] !== null : stored !== undefined
                                const value = pending ? draft[def.key] ?? "" : stored ?? ""
                                return (
                                    <div key={def.key} className="px-4 py-3 flex flex-col gap-2">
                                        <div className="flex items-center justify-between gap-3">
                                            <p className="text-sm">{def.label}</p>
                                            <span className="text-xs text-text/40 whitespace-nowrap">
                                                Platform: {formatPolicyValue(def, policy.data?.values[def.key])}
                                            </span>
                                        </div>
                                        {hasOverride ? (
                                            <div className="flex items-center gap-3">
                                                <PolicyInput def={def} value={value} onChange={v => setDraft(d => ({ ...d, [def.key]: v }))} />
                                                <button
                                                    onClick={() => setDraft(d => ({ ...d, [def.key]: null }))}
                                                    className="text-xs text-text/50 hover:text-danger"
                                                >
                                                    Use platform value
                                                </button>
                                            </div>
                                        ) : (
                                            <button
                                                onClick={() => setDraft(d => ({ ...d, [def.key]: policy.data?.values[def.key] ?? def.default }))}
                                                className="self-start text-xs text-primary hover:underline"
                                            >
                                                Set a custom value
                                            </button>
                                        )}
                                    </div>
                                )
                            })}
                        </div>
                        <div className="flex justify-end gap-2 px-4 py-3">
                            <button onClick={() => setDraft({})} disabled={!dirty} className="h-9 px-3 rounded-lg text-sm disabled:opacity-40 bg-text/[0.04]">
                                Discard
                            </button>
                            <button
                                onClick={() => saveOverrides.mutate()}
                                disabled={!dirty || saveOverrides.isPending}
                                className="h-9 px-3 rounded-lg bg-primary text-paper text-sm disabled:opacity-40"
                            >
                                {saveOverrides.isPending ? "Saving…" : "Save policy"}
                            </button>
                        </div>
                    </section>

                    <section className="rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-pale">
                        <div>
                            <p className="text-sm font-medium">{t.suspended ? "Reinstate tenant" : "Suspend tenant"}</p>
                            <p className="text-xs text-text/50">
                                {t.suspended
                                    ? "The owner and their team can sign in and use the dashboard again."
                                    : "Stops the owner and every team member from signing in until reinstated. Their routers keep running."}
                            </p>
                        </div>
                        <button
                            onClick={() => (t.suspended ? suspend.mutate(false) : setConfirmSuspend(true))}
                            disabled={suspend.isPending}
                            className={`h-10 px-4 rounded-lg text-sm whitespace-nowrap disabled:opacity-50 ${t.suspended ? "bg-primary text-paper" : "bg-danger/10 text-danger"}`}
                        >
                            {t.suspended ? (suspend.isPending ? "Reinstating…" : "Reinstate") : "Suspend"}
                        </button>
                    </section>
                </>
            )}

            <div className="flex justify-end">
                <button onClick={onClose} className="h-10 px-4 rounded-lg bg-pale text-sm">Close</button>
            </div>

            <Modal
                open={confirmSuspend}
                onClose={suspend.isPending ? undefined : () => setConfirmSuspend(false)}
                actions={
                    <>
                        <button onClick={() => setConfirmSuspend(false)} disabled={suspend.isPending} className="disabled:opacity-50 bg-pale px-4 h-10 rounded-lg">Cancel</button>
                        <button onClick={() => suspend.mutate(true)} disabled={suspend.isPending} className="bg-danger text-paper px-4 h-10 rounded-lg disabled:opacity-60">
                            {suspend.isPending ? "Suspending…" : "Suspend"}
                        </button>
                    </>
                }
            >
                <h3 className="text-lg font-semibold mb-2">Suspend {t?.name || t?.email}?</h3>
                <p className="text-sm text-text/60">They and their team are signed out straight away.</p>
            </Modal>
        </div>
    )
}

/* ---------- Page ---------- */

const Tenants = () => {
    const [search, setSearch] = useState("")
    const q = useDebounced(search)
    const { data, isLoading } = useQuery({ queryKey: platformKeys.tenants(q), queryFn: () => platformApi.tenants(q) })
    const [openId, setOpenId] = useState<number | null>(null)

    const rows: Tenant[] = data ?? []

    return (
        <div className="flex flex-col gap-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h3 className="text-xl font-semibold">Tenants</h3>
                    <p className="text-sm text-text/40">Operators running hotspots on the platform</p>
                </div>
                <div className="bg-field rounded-lg h-10 flex items-center w-full sm:w-72 px-3 gap-2 focus-within:ring-2 focus-within:ring-primary/30">
                    <MagnifyingGlassIcon size={16} className="text-text/40" />
                    <input
                        className="bg-transparent outline-none w-full text-sm"
                        placeholder="Search name, email or phone"
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                    />
                </div>
            </div>


            {/* Mobile: cards */}
            <div className="md:hidden flex flex-col gap-3">
                {isLoading && <SkeletonCards avatar figures={4} />}
                {!isLoading && rows.length === 0 && <p className="py-8 text-center text-sm text-text/40">No tenants found</p>}
                {rows.map(t => (
                    <button key={t.id} onClick={() => setOpenId(t.id)} className="text-left rounded-lg p-4 flex flex-col gap-3 active:bg-pale bg-text/[0.04]">
                        <div className="flex items-start justify-between gap-3">
                            <Person name={t.name} photo={t.photo} sub={t.email} />
                            <Pill suspended={t.suspended} />
                        </div>
                        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                            <div><dt className="text-xs text-text/40">Gross sales</dt><dd>{formatUGX(t.grossSales)}</dd></div>
                            <div><dt className="text-xs text-text/40">Commission · {rates(t)}</dt><dd>{formatUGX(t.commission)}</dd></div>
                            <div><dt className="text-xs text-text/40">Wallet</dt><dd>{formatUGX(t.balance)}</dd></div>
                            <div><dt className="text-xs text-text/40">Routers online</dt><dd>{t.onlineRouters} / {t.routers}</dd></div>
                        </dl>
                    </button>
                ))}
            </div>

            <ConsoleTable
                avatar
                loading={isLoading}
                empty={rows.length === 0 ? "No tenants found" : undefined}
                columns={[
                    { label: "Tenant" }, { label: "Status" }, { label: "Routers online", right: true },
                    { label: "Gross sales", right: true }, { label: "Commission", right: true }, { label: "Wallet", right: true }, { label: "" },
                ]}
            >
                {rows.map(t => (
                    <tr key={t.id} onClick={() => setOpenId(t.id)} className="cursor-pointer transition-colors hover:bg-text/[0.04]">
                        <Td><Person name={t.name} photo={t.photo} sub={t.email} /></Td>
                        <Td><Pill suspended={t.suspended} /></Td>
                        <Td right className={t.routers ? "" : "text-text/40"}>{t.routers ? `${t.onlineRouters} of ${t.routers}` : "None"}</Td>
                        <Td right className={t.grossSales ? "" : "text-text/40"}>{formatUGX(t.grossSales)}</Td>
                        <Td right>
                            <p className={t.commission ? "" : "text-text/40"}>{formatUGX(t.commission)}</p>
                            <p className={`text-xs whitespace-nowrap ${t.overrides["payments.commissionPercent"] !== undefined || t.overrides["payments.voucherFeePercent"] !== undefined ? "text-primary" : "text-text/40"}`}>{rates(t)}</p>
                        </Td>
                        <Td right className={t.balance ? "font-medium" : "text-text/40"}>{formatUGX(t.balance)}</Td>
                        <Td right>{!t.suspended && <OpenConsole userId={t.id} />}</Td>
                    </tr>
                ))}
            </ConsoleTable>

            <Modal open={openId !== null} onClose={() => setOpenId(null)} position="right">
                {openId !== null && <TenantDrawer id={openId} onClose={() => setOpenId(null)} />}
            </Modal>
        </div>
    )
}

export default Tenants
