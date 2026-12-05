import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { PrinterIcon, TicketIcon } from "@phosphor-icons/react"
import Dropdown from "../../components/Dropdown"
import Loader from "../../components/Loader"
import { AgentPackage, SoldVoucher, agentApi, agentKeys, money } from "../../api/agent"
import { notifyError } from "../../utils/notify"
import VoucherResult from "./VoucherResult"
import Skeleton from "../../components/Skeleton"

type Mode = "new" | "printed"

/**
 * The counter screen: pick a package (or type a printed card's code),
 * optionally note the customer, sell, then share the code.
 */
const Sell = () => {
    const qc = useQueryClient()
    const me = useQuery({ queryKey: agentKeys.me, queryFn: agentApi.me, staleTime: 5 * 60_000 })
    const packages = useQuery({ queryKey: agentKeys.packages, queryFn: agentApi.packages })
    const routers = useQuery({ queryKey: agentKeys.routers, queryFn: agentApi.routers, staleTime: 5 * 60_000 })

    const [mode, setMode] = useState<Mode>("new")
    const [pkg, setPkg] = useState<AgentPackage | null>(null)
    const [code, setCode] = useState("")
    const [phone, setPhone] = useState("")
    const [name, setName] = useState("")
    const [routerId, setRouterId] = useState("")
    const [sold, setSold] = useState<SoldVoucher | null>(null)

    const sell = useMutation({
        mutationFn: agentApi.sell,
        onSuccess: v => {
            setSold(v)
            qc.invalidateQueries({ queryKey: ["agent", "sales"] })
            qc.invalidateQueries({ queryKey: agentKeys.packages })
        },
        // failures are already shown as a toast by the API client
    })

    const reset = () => {
        setSold(null)
        setPkg(null)
        setCode("")
        setPhone("")
        setName("")
        sell.reset()
    }

    const submit = (e: React.FormEvent) => {
        e.preventDefault()
        if (mode === "new" && !pkg) return notifyError("Pick a package first.")
        if (mode === "printed" && !code.trim()) return notifyError("Enter the code printed on the voucher.")
        sell.mutate({
            packageId: mode === "new" ? pkg!.id : undefined,
            voucherCode: mode === "printed" ? code.trim() : undefined,
            phone: phone.trim() || undefined,
            name: name.trim() || undefined,
            routerId: routerId ? Number(routerId) : undefined,
        })
    }

    if (sold) return <VoucherResult voucher={sold} business={me.data?.business} onAnother={reset} />

    const routerList = routers.data ?? []
    const list = packages.data ?? []

    return (
        <form onSubmit={submit} className="flex flex-col gap-6">
            <div>
                <h2 className="text-xl font-semibold">Sell a voucher</h2>
                <p className="text-sm text-text/50">Take payment from the customer, then sell here and share the code.</p>
            </div>

            <div className="grid grid-cols-2 gap-2 bg-paper rounded-xl p-1.5 max-w-md">
                {([
                    { id: "new", label: "New voucher", icon: TicketIcon },
                    { id: "printed", label: "Printed voucher", icon: PrinterIcon },
                ] as const).map(m => (
                    <button
                        key={m.id}
                        type="button"
                        onClick={() => setMode(m.id)}
                        className={`h-10 rounded-lg flex items-center justify-center gap-2 text-sm ${mode === m.id ? "bg-primary text-paper font-medium" : "text-text/60"}`}
                    >
                        <m.icon size={16} /> {m.label}
                    </button>
                ))}
            </div>

            {mode === "new" ? (
                <section className="flex flex-col gap-3">
                    <p className="text-sm font-medium text-text/70">Package</p>
                    {packages.isLoading && (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                            {[0, 1, 2, 3, 4, 5].map(i => <Skeleton key={i} className="h-24 rounded-xl" />)}
                        </div>
                    )}
                    {!packages.isLoading && list.length === 0 && (
                        <p className="text-sm text-text/50 bg-paper rounded-xl p-5">No packages yet. Ask the owner to add some.</p>
                    )}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {list.map(p => {
                            const active = pkg?.id === p.id
                            return (
                                <button
                                    key={p.id}
                                    type="button"
                                    onClick={() => setPkg(p)}
                                    className={`text-left rounded-xl p-4 bg-paper border-2 transition-colors ${active ? "border-primary" : "border-transparent hover:border-text/10"}`}
                                >
                                    <p className="font-semibold truncate">{p.name}</p>
                                    <p className="text-lg font-bold mt-1">{money(p.price, p.currency)}</p>
                                    <p className="text-xs text-text/50 mt-1">
                                        {[p.duration, p.dataLimit, p.speedLimit].filter(Boolean).join(" · ") || "Unlimited"}
                                    </p>
                                    {p.stock > 0 && <p className="text-xs text-primary mt-2">{p.stock} printed in stock</p>}
                                </button>
                            )
                        })}
                    </div>
                </section>
            ) : (
                <section className="flex flex-col gap-2 max-w-md">
                    <label className="text-sm font-medium text-text/70" htmlFor="printed-code">Code on the printed voucher</label>
                    <input
                        id="printed-code"
                        value={code}
                        onChange={e => setCode(e.target.value.toUpperCase())}
                        placeholder="e.g. 7KX4MP"
                        autoComplete="off"
                        className="bg-field rounded-lg h-12 px-4 outline-none font-mono tracking-widest text-lg"
                    />
                    <p className="text-xs text-text/45">The voucher is recorded as sold by you and starts working right away.</p>
                </section>
            )}

            <section className="grid sm:grid-cols-2 gap-3 max-w-2xl">
                <label className="flex flex-col gap-1.5">
                    <span className="text-sm font-medium text-text/70">Customer phone <span className="text-text/40 font-normal">(optional)</span></span>
                    <input
                        type="tel"
                        inputMode="tel"
                        value={phone}
                        onChange={e => setPhone(e.target.value)}
                        placeholder="For receipts and WhatsApp"
                        className="bg-field rounded-lg h-12 px-4 outline-none"
                    />
                </label>
                <label className="flex flex-col gap-1.5">
                    <span className="text-sm font-medium text-text/70">Customer name <span className="text-text/40 font-normal">(optional)</span></span>
                    <input value={name} onChange={e => setName(e.target.value)} className="bg-field rounded-lg h-12 px-4 outline-none" />
                </label>
                {routerList.length > 1 && (
                    <div className="sm:col-span-2">
                        <Dropdown
                            label="Hotspot"
                            value={routerId}
                            onChange={setRouterId}
                            placeholder="Any hotspot"
                            options={routerList.map(r => ({ value: String(r.id), label: r.name }))}
                        />
                    </div>
                )}
            </section>

            <div className="sticky bottom-20 md:bottom-4 max-w-2xl">
                <button
                    type="submit"
                    disabled={sell.isPending}
                    className="h-14 w-full rounded-xl bg-primary text-paper font-semibold text-base disabled:opacity-60"
                >
                    <Loader loading={sell.isPending}>
                        {mode === "new" ? (pkg ? `Sell ${pkg.name} · ${money(pkg.price, pkg.currency)}` : "Sell voucher") : "Sell printed voucher"}
                    </Loader>
                </button>
            </div>
        </form>
    )
}

export default Sell
