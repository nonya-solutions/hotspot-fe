import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { formatPhoneNumber } from "react-phone-number-input"
import type { Country } from "react-phone-number-input"
import { ArrowUpRightIcon, BankIcon, HandCoinsIcon, UsersThreeIcon, WalletIcon } from "@phosphor-icons/react"
import Modal from "../../components/Modal"
import MoneyField from "../../components/MoneyField"
import PhoneField, { isValidPhone, profilePhone } from "../../components/PhoneField"
import { useAuthStore } from "../../store/auth"
import SearchField from "../../components/SearchField"
import Skeleton from "../../components/Skeleton"
import StatCard from "../../components/StatCard"
import BankLogo, { networkForPhone } from "../../components/BankLogo"
import { formatUGX } from "../../components/core"
import { platformApi, platformKeys } from "../../api/platform"
import { usePaymentConfig } from "../../api/payment"
import { getCountry, getMinAmount } from "../../utils/currency"
import { notifyError, notifySuccess } from "../../utils/notify"
import { matches } from "../../utils/search"

const PROVIDERS: Record<string, string> = { pawapay: "pawaPay", intasend: "IntaSend", flutterwave: "Flutterwave" }

const STATUS: Record<string, { label: string; style: string }> = {
    pending: { label: "Pending", style: "text-orange-400" },
    processing: { label: "Sending", style: "text-sky-400" },
    success: { label: "Paid", style: "text-primary" },
    failed: { label: "Failed", style: "text-danger" },
}

/**
 * The platform's own money: commission, fees and SMS charges. The API
 * limits withdrawals to it, so tenants' balances can't be spent here.
 */
const PlatformWallet = () => {
    const qc = useQueryClient()
    const { data: w, isLoading, isError, error } = useQuery({ queryKey: platformKeys.wallet, queryFn: platformApi.wallet })
    const { data: history } = useQuery({ queryKey: platformKeys.withdrawals, queryFn: platformApi.withdrawals })
    const [search, setSearch] = useState("")
    const withdrawals = (history ?? []).filter(p => matches(search, p.phoneAccount, p.tenantName, p.amount, p.transactionId, STATUS[p.status]?.label))
    const market = usePaymentConfig().data?.payout
    const country = (market?.country || getCountry()) as Country

    const [open, setOpen] = useState(false)
    const myPhone = useAuthStore(s => s.user?.phone)
    const [phone, setPhone] = useState("")
    const [amount, setAmount] = useState("")

    const value = Number(amount.replace(/\D/g, "")) || 0
    const available = w?.available ?? 0
    const problem = value > available
        ? `You can withdraw up to ${formatUGX(available)} now`
        : value > 0 && value < getMinAmount() ? `The minimum is ${formatUGX(getMinAmount())}` : ""
    const network = networkForPhone(phone)

    const withdraw = useMutation({
        mutationFn: () => platformApi.withdraw({ phoneAccount: phone, amount: value }),
        onSuccess: () => {
            notifySuccess("Withdrawal sent")
            setOpen(false)
        },
        onError: (e: Error) => notifyError(e.message),
        onSettled: () => qc.invalidateQueries({ queryKey: ["platform"] }),
    })
    const canSend = isValidPhone(phone) && value > 0 && !problem && !withdraw.isPending

    const start = () => {
        setPhone(profilePhone(myPhone, country))
        setAmount("")
        setOpen(true)
    }

    const provider = PROVIDERS[market?.provider ?? ""] ?? "the payment provider"
    const held = w?.providerBalance ?? null

    const lines: [string, number][] = w ? [
        ["Commission on Mobile Money sales", w.commission],
        ["Top-up fees", w.topupFees ?? 0],
        ["Voucher fees", w.voucherFees],
        ["PPPoE cash fees", w.pppoeFees],
        ["Payout fees", w.payoutFees],
        ["SMS charges", w.smsCharges],
        ...(w.unrecorded > 0 ? [[`At ${provider}, not in the app's records`, w.unrecorded] as [string, number]] : []),
        ["Payment provider fees", -w.providerFees],
        ["Not collected yet (tenants below zero)", -w.uncollected],
        ["Withdrawn", -w.withdrawn],
    ] : []

    return (
        <div className="flex flex-col gap-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                    <h3 className="text-xl font-semibold">Platform wallet</h3>
                    <p className="text-sm text-text/40">What the platform has earned. Tenants' balances are never part of it.</p>
                </div>
                <button
                    onClick={start}
                    disabled={available <= 0}
                    className="h-10 px-4 rounded-lg bg-primary text-paper text-sm flex items-center gap-2 disabled:opacity-40"
                >
                    <ArrowUpRightIcon size={16} weight="bold" />
                    Withdraw
                </button>
            </div>

            {isError && <p className="rounded-lg bg-danger/10 px-4 py-3 text-sm text-danger">{(error as Error).message}</p>}
            {isLoading && <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">{[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-32" />)}</div>}

            {w && (
                <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                        <StatCard
                            icon={<BankIcon size={18} weight="fill" />}
                            label={`Money at ${provider}`}
                            title={held === null ? "—" : formatUGX(Math.floor(held))}
                            caption={held === null ? "Couldn't be checked just now" : market?.environment === "sandbox" ? "Test money" : "Live balance"}
                        />
                        <StatCard icon={<WalletIcon size={18} weight="fill" />} label="Available to withdraw" title={formatUGX(w.available)} caption="To Mobile Money, no fee" />
                        <StatCard icon={<HandCoinsIcon size={18} weight="fill" />} label="Wallet balance" title={formatUGX(w.balance)} caption="Yours and not withdrawn" />
                        <StatCard
                            icon={<UsersThreeIcon size={18} weight="fill" />}
                            label="Owed to tenants"
                            title={formatUGX(w.owedToTenants)}
                            caption="Not yours to withdraw"
                        />
                    </div>
                    {w.note && <p className="rounded-lg bg-orange-400/10 px-4 py-3 text-sm text-orange-400">{w.note}</p>}

                    <section className="rounded-xl bg-pale px-4 py-2 divide-y divide-text/5">
                        {lines.map(([label, v]) => (
                            <div key={label} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                                <span className="text-text/60">{label}</span>
                                <span className="font-medium whitespace-nowrap">{v < 0 ? `− ${formatUGX(-v)}` : formatUGX(v || 0)}</span>
                            </div>
                        ))}
                        <div className="flex items-center justify-between gap-4 py-2.5 text-sm font-semibold">
                            <span>Wallet balance</span>
                            <span className="whitespace-nowrap">{formatUGX(w.balance)}</span>
                        </div>
                    </section>
                </>
            )}

            <section className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="font-medium">Withdrawals</p>
                    {(history ?? []).length > 0 && <SearchField value={search} onChange={setSearch} placeholder="Search number, name or amount" />}
                </div>
                <div className="rounded-xl bg-pale divide-y divide-text/5">
                    {withdrawals.length === 0 && <p className="px-4 py-8 text-center text-sm text-text/40">{search.trim() ? "No withdrawals match that search" : "No withdrawals yet"}</p>}
                    {withdrawals.map(p => (
                        <div key={p.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                            <div className="flex-1 min-w-0">
                                <p className="truncate">{formatPhoneNumber(p.phoneAccount) || p.phoneAccount}</p>
                                <p className="text-xs text-text/40 truncate">
                                    {new Date(p.createdAt).toLocaleString()} · {p.tenantName}
                                    {p.status === "failed" && p.failureReason ? ` · ${p.failureReason}` : ""}
                                </p>
                            </div>
                            <div className="text-right whitespace-nowrap">
                                <p className="font-medium">{formatUGX(p.amount)}</p>
                                <p className={`text-xs ${STATUS[p.status]?.style ?? ""}`}>{STATUS[p.status]?.label ?? p.status}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </section>

            <Modal
                open={open}
                onClose={withdraw.isPending ? undefined : () => setOpen(false)}
                position="right"
                actions={
                    <div className="flex gap-3 justify-end w-full">
                        <button type="button" onClick={() => setOpen(false)} disabled={withdraw.isPending} className="h-11 px-5 rounded-lg text-text/70 hover:bg-pale bg-text/[0.04]">
                            Cancel
                        </button>
                        <button type="button" onClick={() => withdraw.mutate()} disabled={!canSend} className="h-11 px-5 rounded-lg bg-primary text-paper disabled:opacity-40">
                            {withdraw.isPending ? "Sending…" : value > 0 ? `Send ${formatUGX(value)}` : "Send"}
                        </button>
                    </div>
                }
            >
                <div className="flex flex-col gap-4 p-1">
                    <div>
                        <h2 className="text-lg font-semibold">Withdraw earnings</h2>
                        <p className="text-sm text-text/60">Up to {formatUGX(available)}, sent straight away. It can't be undone.</p>
                    </div>
                    <PhoneField
                        key={country}
                        label="Mobile Money number"
                        value={phone}
                        onChange={setPhone}
                        defaultCountry={country}
                        countries={[country]}
                        placeholder={market?.phoneExample || undefined}
                    />
                    {network && (
                        <div className="-mt-2 flex items-center gap-2 text-xs text-text/60">
                            <BankLogo institution={network} size={18} />
                            Sending to {network.name}
                        </div>
                    )}
                    <MoneyField label="Amount" value={amount} onChange={setAmount} country={country} />
                    {problem && <p className="-mt-2 text-xs text-danger">{problem}</p>}
                </div>
            </Modal>
        </div>
    )
}

export default PlatformWallet
