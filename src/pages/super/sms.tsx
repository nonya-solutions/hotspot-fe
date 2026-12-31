import { useState } from "react"
import { Link } from "react-router"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { Country } from "react-phone-number-input"
import Dropdown from "../../components/Dropdown"
import Modal from "../../components/Modal"
import PhoneField, { isValidPhone, profilePhone } from "../../components/PhoneField"
import { useAuthStore } from "../../store/auth"
import { SkeletonForm } from "../../components/Skeleton"
import { formatUGX } from "../../components/core"
import { platformApi, platformKeys, type SmsAccount, type SmsProvider } from "../../api/platform"
import { getCountry } from "../../utils/currency"
import { notifyError, notifyExactError, notifySuccess } from "../../utils/notify"
import { masked, noFill } from "../../utils/noFill"

const credit = (a: SmsAccount) =>
    a.currency === "credits" ? `${a.balance.toLocaleString()} credits` : formatUGX(a.balance)

/**
 * Who sends the platform's texts. Keys are write-only: the API returns
 * just their last characters. Changes apply to the next text.
 */
const Sms = () => {
    const qc = useQueryClient()
    const { data, isLoading, isError, error } = useQuery({ queryKey: platformKeys.sms, queryFn: platformApi.sms, staleTime: 60_000 })

    // Edits only; everything else shows what the server has.
    const [roles, setRoles] = useState<{ main?: string; backup?: string }>({})
    const [keys, setKeys] = useState<Record<string, Record<string, string>>>({})
    const [testing, setTesting] = useState<SmsProvider | null>(null)
    const myPhone = useAuthStore(s => s.user?.phone)
    const [phone, setPhone] = useState("")

    const providers = data?.providers ?? []
    const main = roles.main ?? providers.find(p => p.role === "main")?.name ?? ""
    const backup = roles.backup ?? providers.find(p => p.role === "backup")?.name ?? ""
    const dirty = Object.keys(roles).length > 0 || Object.keys(keys).length > 0
    const reset = () => { setRoles({}); setKeys({}) }

    const save = useMutation({
        mutationFn: () => platformApi.saveSms({ main, backup, keys }),
        onSuccess: () => {
            notifySuccess("SMS settings saved")
            reset()
            qc.invalidateQueries({ queryKey: platformKeys.sms })
        },
        onError: (e: Error) => notifyError(e.message),
    })

    const test = useMutation({
        mutationFn: () => platformApi.testSms({ provider: testing?.name ?? "", phone }),
        onSuccess: r => {
            notifySuccess(r.message)
            setTesting(null)
            qc.invalidateQueries({ queryKey: platformKeys.sms })
        },
        onError: (e: Error) => notifyExactError(e.message),
    })

    const country = getCountry() as Country
    const label = (name: string) => providers.find(p => p.name === name)?.label ?? name
    const options = providers.map(p => ({ value: p.name, label: p.label }))

    return (
        <div className="flex flex-col gap-6 max-w-3xl">
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                    <h3 className="text-xl font-semibold">SMS providers</h3>
                    <p className="text-sm text-text/40">
                        Who sends voucher codes. What tenants pay per text is in <Link to="/super/policy" className="text-primary">Platform policy</Link>.
                    </p>
                </div>
                <div className="flex gap-2">
                    <button onClick={reset} disabled={!dirty || save.isPending} className="h-10 px-4 rounded-lg text-sm disabled:opacity-40 bg-text/[0.04]">
                        Discard
                    </button>
                    <button onClick={() => save.mutate()} disabled={!dirty || save.isPending} className="h-10 px-4 rounded-lg bg-primary text-paper text-sm disabled:opacity-40">
                        {save.isPending ? "Saving…" : "Save changes"}
                    </button>
                </div>
            </div>

            {isLoading && <SkeletonForm fields={5} />}
            {isError && <p className="rounded-lg bg-danger/10 px-4 py-3 text-sm text-danger">{(error as Error).message}</p>}

            {data && (
                <>
                    {data.source === "off" && (
                        <p className="rounded-lg bg-orange-400/10 px-4 py-3 text-sm text-orange-400">
                            No texts are being sent. Enter a provider's keys below and choose it as the main one.
                        </p>
                    )}
                    {data.source === "server" && (
                        <p className="rounded-lg bg-text/[0.04] px-4 py-3 text-sm text-text/60">
                            Texts go through {label(data.sending)}, set up on the server. Choosing a main provider here replaces it.
                        </p>
                    )}

                    <section className="rounded-xl bg-pale p-4 flex flex-col gap-3">
                        <div className="grid gap-4 sm:grid-cols-2">
                            <Dropdown
                                label="Main provider"
                                value={main}
                                placeholder="Not chosen"
                                options={options}
                                onChange={v => setRoles(r => ({ ...r, main: v, ...(v === backup ? { backup: "" } : {}) }))}
                            />
                            <Dropdown
                                label="Backup provider"
                                value={backup}
                                placeholder="None"
                                options={[{ value: "", label: "None" }, ...options.filter(o => o.value !== main)]}
                                onChange={v => setRoles(r => ({ ...r, backup: v }))}
                            />
                        </div>
                        <p className="text-xs text-text/50">
                            The backup sends a text straight away when the main provider refuses it, can't be reached or holds it for review.
                        </p>
                    </section>

                    {providers.map(p => (
                        <section key={p.name} className="rounded-xl bg-pale p-4 flex flex-col gap-4">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="min-w-0">
                                    <p className="font-medium">
                                        {p.label}
                                        {p.name === main && <span className="ml-2 text-xs text-primary">Main</span>}
                                        {p.name === backup && <span className="ml-2 text-xs text-text/50">Backup</span>}
                                    </p>
                                    {p.account && (
                                        <p className="text-xs text-text/50">
                                            Credit: {credit(p.account)}
                                            {p.account.costPerSms > 0 && ` · ${formatUGX(p.account.costPerSms)} per SMS`}
                                        </p>
                                    )}
                                    {p.problem && <p className="text-xs text-danger">{p.problem}</p>}
                                    {!p.ready && !p.problem && <p className="text-xs text-text/40">Not set up</p>}
                                    <a href={p.site} target="_blank" rel="noreferrer" className="text-xs text-primary">Open {p.label}</a>
                                </div>
                                <button
                                    onClick={() => { setPhone(profilePhone(myPhone, country)); setTesting(p) }}
                                    disabled={!p.ready || !!keys[p.name]}
                                    className="h-9 px-3 rounded-lg text-sm bg-text/[0.04] disabled:opacity-40"
                                >
                                    Send a test
                                </button>
                            </div>
                            <div className="grid gap-4 sm:grid-cols-2">
                                {p.fields.map(f => (
                                    <label key={f.key} className="flex flex-col gap-1 min-w-0">
                                        <span className="text-sm text-text/60">{f.label}{f.optional && " (optional)"}</span>
                                        <input
                                            type="text"
                                            autoComplete="off"
                                            spellCheck={false}
                                            {...(f.secret ? noFill : {})}
                                            className={`bg-field rounded-lg h-11 w-full px-3 text-sm outline-none focus:ring-2 focus:ring-primary/30 ${f.secret ? masked : ""}`}
                                            value={keys[p.name]?.[f.key] ?? (f.secret ? "" : f.value)}
                                            placeholder={f.secret && f.set ? `Saved (${f.value}). Type to replace` : "Not set"}
                                            onChange={e => {
                                                const value = e.target.value
                                                setKeys(k => ({ ...k, [p.name]: { ...k[p.name], [f.key]: value } }))
                                            }}
                                        />
                                    </label>
                                ))}
                            </div>
                        </section>
                    ))}
                </>
            )}

            <Modal
                open={!!testing}
                onClose={test.isPending ? undefined : () => setTesting(null)}
                actions={
                    <>
                        <button onClick={() => setTesting(null)} disabled={test.isPending} className="bg-pale px-4 h-10 rounded-lg">Cancel</button>
                        <button onClick={() => test.mutate()} disabled={!isValidPhone(phone) || test.isPending} className="bg-primary text-paper px-4 h-10 rounded-lg disabled:opacity-40">
                            {test.isPending ? "Sending…" : "Send test"}
                        </button>
                    </>
                }
            >
                <div className="flex flex-col gap-4">
                    <div>
                        <p className="font-semibold">Test {testing?.label}</p>
                        <p className="text-sm text-text/60">Sends one real text, paid from your {testing?.label} credit.</p>
                    </div>
                    <PhoneField label="Phone number" value={phone} onChange={setPhone} defaultCountry={country} countries={[country]} />
                </div>
            </Modal>
        </div>
    )
}

export default Sms
