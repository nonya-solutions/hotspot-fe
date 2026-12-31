import { useState, type ReactNode } from "react"
import { Link } from "react-router"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { Country } from "react-phone-number-input"
import Dropdown from "../../components/Dropdown"
import PhoneField, { isValidPhone, profilePhone } from "../../components/PhoneField"
import { platformApi, platformKeys } from "../../api/platform"
import { requestPermission, syncPush, usePermissions } from "../../pwa/permissions"
import { useAuthStore } from "../../store/auth"
import { getCountry } from "../../utils/currency"
import { notifyError, notifyExactError, notifySuccess } from "../../utils/notify"

const Section = ({ title, caption, children }: { title: string; caption: ReactNode; children: ReactNode }) => (
    <section className="rounded-xl bg-pale p-4 flex flex-col gap-4">
        <div>
            <p className="font-medium">{title}</p>
            <p className="text-sm text-text/60">{caption}</p>
        </div>
        {children}
    </section>
)

const button = "self-start h-11 px-5 rounded-lg bg-primary text-paper text-sm disabled:opacity-40"

const TextTest = () => {
    const qc = useQueryClient()
    const country = getCountry() as Country
    const myPhone = useAuthStore(s => s.user?.phone)
    const [phone, setPhone] = useState(() => profilePhone(myPhone, country))
    const [provider, setProvider] = useState("")
    const { data } = useQuery({ queryKey: platformKeys.sms, queryFn: platformApi.sms, staleTime: 60_000 })

    const test = useMutation({
        mutationFn: () => platformApi.testSms({ provider, phone }),
        onSuccess: r => {
            notifySuccess(r.message)
            qc.invalidateQueries({ queryKey: platformKeys.sms })
        },
        onError: (e: Error) => notifyExactError(e.message),
    })

    return (
        <Section
            title="Text message"
            caption={<>Sends one real text, paid from the provider's credit. Providers are set up in <Link to="/super/sms" className="text-primary">SMS</Link>.</>}
        >
            <div className="grid gap-4 sm:grid-cols-2">
                <Dropdown
                    label="Send through"
                    value={provider}
                    options={[
                        { value: "", label: "Same as customers' texts" },
                        ...(data?.providers ?? []).filter(p => p.ready).map(p => ({ value: p.name, label: p.label })),
                    ]}
                    onChange={setProvider}
                />
                <PhoneField label="Phone number" value={phone} onChange={setPhone} defaultCountry={country} countries={[country]} />
            </div>
            <button onClick={() => test.mutate()} disabled={!isValidPhone(phone) || test.isPending} className={button}>
                {test.isPending ? "Sending…" : "Send test text"}
            </button>
        </Section>
    )
}

const EmailTest = () => {
    const myEmail = useAuthStore(s => s.user?.email)
    const [email, setEmail] = useState(myEmail ?? "")
    const test = useMutation({
        mutationFn: () => platformApi.testEmail({ email: email.trim() }),
        onSuccess: r => notifySuccess(r.message),
        onError: (e: Error) => notifyError(e.message),
    })

    return (
        <Section
            title="Email"
            caption={<>Sends one real email with the saved settings. The sender is set in <Link to="/super/settings" className="text-primary">Server settings</Link>.</>}
        >
            <form className="flex flex-col gap-4" onSubmit={e => { e.preventDefault(); if (!test.isPending) test.mutate() }}>
                <label className="flex flex-col gap-1">
                    <span className="text-sm text-text/60">Email address</span>
                    <input
                        type="email"
                        required
                        autoComplete="email"
                        className="bg-field rounded-lg h-12 w-full px-4 outline-none focus:ring-2 focus:ring-primary/30"
                        value={email}
                        onChange={e => setEmail(e.target.value)}
                    />
                </label>
                <button type="submit" disabled={!email.trim() || test.isPending} className={button}>
                    {test.isPending ? "Sending…" : "Send test email"}
                </button>
            </form>
        </Section>
    )
}

const PushTest = () => {
    const { notifications } = usePermissions()
    const test = useMutation({
        mutationFn: async () => {
            // Not allowed here yet: ask first. Other devices still get the test.
            if (notifications === "prompt") await requestPermission("notifications")
            else await syncPush()
            return platformApi.testPush()
        },
        onSuccess: r => notifySuccess(r.message),
        onError: (e: Error) => notifyError(e.message),
    })

    return (
        <Section title="Phone notification" caption="Sends a notification to every device where you're signed in with notifications on. Nobody else gets it.">
            {notifications === "denied" && (
                <p className="rounded-lg bg-orange-400/10 px-4 py-3 text-sm text-orange-400">
                    Notifications are blocked on this device. Allow them in the browser's settings for this site to get the test here.
                </p>
            )}
            {notifications === "unsupported" && (
                <p className="rounded-lg bg-text/[0.04] px-4 py-3 text-sm text-text/60">
                    This browser can't show notifications. On iPhone, add NonyFi to the home screen first.
                </p>
            )}
            <button onClick={() => test.mutate()} disabled={test.isPending} className={button}>
                {test.isPending ? "Sending…" : "Send test notification"}
            </button>
        </Section>
    )
}

const StorageTest = () => {
    const test = useMutation({
        mutationFn: platformApi.testStorage,
        onSuccess: r => notifySuccess(r.message),
        onError: (e: Error) => notifyExactError(e.message),
    })

    return (
        <Section
            title="File storage"
            caption={<>Saves, reads and removes a small file in the S3 bucket. The bucket is set in <Link to="/super/settings" className="text-primary">Server settings</Link>.</>}
        >
            <button onClick={() => test.mutate()} disabled={test.isPending} className={button}>
                {test.isPending ? "Testing…" : "Test storage"}
            </button>
        </Section>
    )
}

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })
const fileSize = (n: number) => n < 1048576 ? `${Math.ceil(n / 1024)} KB` : `${(n / 1048576).toFixed(1)} MB`

const BackupTest = () => {
    const qc = useQueryClient()
    const { data } = useQuery({
        queryKey: platformKeys.backup,
        queryFn: platformApi.backup,
        refetchInterval: q => q.state.data?.last?.status === "running" ? 4000 : false,
    })
    const start = useMutation({
        mutationFn: platformApi.sendBackup,
        onSuccess: r => notifySuccess(r.message),
        onError: (e: Error) => notifyError(e.message),
        onSettled: () => qc.invalidateQueries({ queryKey: platformKeys.backup }),
    })
    const last = data?.last
    const running = last?.status === "running"

    return (
        <Section
            title="Database backup"
            caption={<>Emails a zipped copy of the database to {data?.to.join(", ") || "the saved address"}. The time and address are set in <Link to="/super/settings" className="text-primary">Server settings</Link>.</>}
        >
            {data && (
                <div className="text-sm text-text/60">
                    {last?.status === "sent" && <p>Last sent {when(last.startedAt)} ({fileSize(last.size)})</p>}
                    {!last && <p>No backup has been sent yet</p>}
                    <p>{data.next ? `Next: ${when(data.next)}` : "Automatic backups are off"}</p>
                </div>
            )}
            {last?.status === "failed" && (
                <p className="rounded-lg bg-danger/10 px-4 py-3 text-sm text-danger">{when(last.startedAt)}: {last.error}</p>
            )}
            <button onClick={() => start.mutate()} disabled={running || start.isPending} className={button}>
                {running || start.isPending ? "Sending…" : "Send a backup now"}
            </button>
        </Section>
    )
}

/** Checks that messages really go out and that files can be stored. */
const Testing = () => (
    <div className="flex flex-col gap-6 max-w-3xl">
        <div>
            <h3 className="text-xl font-semibold">Testing</h3>
            <p className="text-sm text-text/40">Check that messages, file storage and backups work, using the settings in use now</p>
        </div>
        <TextTest />
        <EmailTest />
        <PushTest />
        <StorageTest />
        <BackupTest />
    </div>
)

export default Testing
