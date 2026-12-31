import { useEffect, useState } from "react"
import { useParams } from "react-router"
import { useMutation, useQuery } from "@tanstack/react-query"
import { CheckCircleIcon } from "@phosphor-icons/react"
import { pppoeApi, type PPPoEPayment } from "../api/pppoe"
import Logo from "../components/Logo"
import PromptHelp from "../components/PromptHelp"
import PhoneField, { isValidPhone } from "../components/PhoneField"
import { SkeletonForm } from "../components/Skeleton"
import { POLL_INTERVAL_MS } from "../config/payments"

const open = (p?: PPPoEPayment | null) => p?.status === "pending" || p?.status === "processing"

/** A PPPoE customer's own payment page. Opened from a link: no sign-in. */
const Pay = () => {
    const { key = "" } = useParams()
    const page = useQuery({ queryKey: ["pay", key], queryFn: () => pppoeApi.page(key), staleTime: 0 })
    const [phone, setPhone] = useState("")
    const [started, setStarted] = useState<PPPoEPayment | null>(null)

    const pay = useMutation({ mutationFn: () => pppoeApi.pay(key, phone), onSuccess: setStarted })
    const status = useQuery({
        queryKey: ["pay", key, started?.reference],
        queryFn: () => pppoeApi.payment(key, started!.reference, started!.token ?? ""),
        enabled: open(started),
        refetchInterval: q => (q.state.data && !open(q.state.data) ? false : POLL_INTERVAL_MS),
    })
    const payment = status.data ?? started
    const done = payment?.status === "successful"
    const failed = Boolean(payment) && !done && !open(payment)

    // Show the new date once it is paid.
    const { refetch } = page
    useEffect(() => { if (done) void refetch() }, [done, refetch])

    const d = page.data
    const date = d?.expiresAt ? new Date(d.expiresAt) : null
    const over = date !== null && date.getTime() <= Date.now()
    const when = date?.toLocaleDateString([], { day: "numeric", month: "long", year: "numeric" })
    const price = d ? `${d.currency} ${d.price.toLocaleString()}` : ""

    return (
        <main className="min-h-dvh flex items-center justify-center bg-paper px-5 py-10">
            <div className="w-full max-w-md flex flex-col gap-6">
                <Logo size={26} />
                {page.isLoading && <SkeletonForm fields={3} />}
                {page.isError && !d && (
                    <div className="flex flex-col gap-3">
                        <h1 className="text-xl font-semibold">We couldn't open this page</h1>
                        <p className="text-sm text-text/60">{page.error.message}</p>
                        <button onClick={() => page.refetch()} className="h-11 px-5 rounded-lg bg-text/[0.06] self-start">Try again</button>
                    </div>
                )}
                {d && (
                    <>
                        <div>
                            <h1 className="text-2xl font-semibold tracking-tight">{done ? "Payment received" : "Pay for your internet"}</h1>
                            {d.business && <p className="mt-1 text-sm text-text/60">{d.business}</p>}
                        </div>
                        <dl className="rounded-xl bg-pale px-4 divide-y divide-text/[0.06] text-sm">
                            {([
                                ["Customer", d.name],
                                ["Account", d.username],
                                ["Plan", [d.plan, d.duration.toLowerCase()].filter(Boolean).join(" · ")],
                                [over ? "Expired on" : "Paid until", when ?? "Starts on first use"],
                            ] as const).map(([k, v]) => (
                                <div key={k} className="flex justify-between gap-4 py-3">
                                    <dt className="text-text/60">{k}</dt>
                                    <dd className="font-medium text-right">{v}</dd>
                                </div>
                            ))}
                        </dl>

                        {done ? (
                            <p className="flex items-start gap-2 text-sm">
                                <CheckCircleIcon size={20} weight="fill" className="text-primary shrink-0" />
                                Your router reconnects by itself, usually within a minute. If it doesn't, switch it off and on.
                            </p>
                        ) : open(payment) ? (
                            <div className="rounded-xl bg-pale p-4 flex flex-col gap-3" role="status">
                                <p className="font-medium">Approve the payment on your phone</p>
                                <p className="text-sm text-text/60">Enter your Mobile Money PIN to pay {price}. This page updates by itself.</p>
                                <PromptHelp steps={payment?.promptHelp} />
                                {payment?.checkoutUrl && (
                                    <a href={payment.checkoutUrl} target="_blank" rel="noopener noreferrer" className="h-11 px-5 rounded-lg bg-primary text-paper flex items-center self-start">Continue to pay</a>
                                )}
                            </div>
                        ) : d.reason ? (
                            <p className="rounded-xl bg-orange-400/10 px-4 py-3 text-sm text-orange-400">{d.reason}</p>
                        ) : (
                            <form
                                className="flex flex-col gap-4"
                                onSubmit={e => { e.preventDefault(); if (isValidPhone(phone) && !pay.isPending) { setStarted(null); pay.mutate() } }}
                            >
                                <PhoneField label="Mobile Money number" value={phone} onChange={setPhone} placeholder={d.phoneExample || undefined} validate />
                                {failed && !pay.isPending && <p role="alert" className="text-sm text-danger">{payment?.message}</p>}
                                {pay.isError && <p role="alert" className="text-sm text-danger">{pay.error.message}</p>}
                                <button type="submit" disabled={!isValidPhone(phone) || pay.isPending} className="h-12 rounded-lg bg-primary text-paper font-medium disabled:opacity-50">
                                    {pay.isPending ? "Sending the request…" : `Pay ${price}`}
                                </button>
                            </form>
                        )}
                    </>
                )}
            </div>
        </main>
    )
}

export default Pay
