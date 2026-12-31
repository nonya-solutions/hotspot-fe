import { useEffect, useState } from "react"
import { EnvelopeSimpleIcon, LifebuoyIcon, PhoneIcon, UserIcon } from "@phosphor-icons/react"
import Modal from "./Modal"
import PhoneField from "./PhoneField"
import { AuthField } from "./AuthLayout"
import { publicApi, useContact } from "../api/platform"
import { notifySuccess } from "../utils/notify"

/**
 * Help for people the reset code (pages/auth/forgot) can't reach: sends a support request that the platform's
 * super admins see in the console (Support). The reply goes to the email
 * given here. Contact details come from the platform settings.
 */
const ForgotPasswordModal = ({ open, onClose, email: initialEmail = "" }: { open: boolean; onClose: () => void; email?: string }) => {
    const contact = useContact().data
    const [email, setEmail] = useState(initialEmail)
    const [name, setName] = useState("")
    const [phone, setPhone] = useState("")
    const [message, setMessage] = useState("")
    const [sending, setSending] = useState(false)

    useEffect(() => {
        if (open) {
            setEmail(initialEmail)
            setMessage("")
        }
    }, [open, initialEmail])

    const valid = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())

    const send = async () => {
        if (!valid || sending) return
        setSending(true)
        try {
            const res = await publicApi.createSupportRequest({
                email: email.trim(),
                name: name.trim() || undefined,
                phone: phone || undefined,
                topic: "password_reset",
                message: message.trim() || "I can't sign in and need my password reset.",
            })
            if (res) {
                notifySuccess(`Request sent. We'll reply to ${email.trim()}.`)
                onClose()
            }
        } catch {
            // already shown as a toast by the API client
        } finally {
            setSending(false)
        }
    }

    const supportEmail = contact?.["contact.supportEmail"]
    const supportPhone = contact?.["contact.supportPhone"]

    return (
        <Modal
            open={open}
            onClose={onClose}
            className="!w-full !max-w-lg !rounded-xl"
            actions={
                <div className="flex w-full justify-end gap-3">
                    <button type="button" onClick={onClose} className="h-11 rounded-lg bg-pale px-5 text-text/70 hover:bg-text/[0.08]">
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={send}
                        disabled={!valid || sending}
                        className="h-11 rounded-lg bg-primary px-5 font-semibold text-white disabled:opacity-50"
                    >
                        {sending ? "Sending…" : "Send request"}
                    </button>
                </div>
            }
        >
            <div className="flex w-full flex-col gap-5 p-1">
                <div className="flex items-start gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <LifebuoyIcon size={22} weight="fill" />
                    </span>
                    <div className="min-w-0">
                        <h2 className="text-lg font-semibold">Get help signing in</h2>
                        <p className="text-sm text-text/55">
                            Tell us the email you sign in with. Our support team will verify it's you and help you get back in.
                        </p>
                    </div>
                </div>

                <AuthField
                    label="Account email"
                    type="email"
                    icon={<EnvelopeSimpleIcon size={18} />}
                    value={email}
                    onChange={setEmail}
                    placeholder="you@business.com"
                    autoComplete="email"
                />
                <AuthField
                    label="Your name (optional)"
                    icon={<UserIcon size={18} />}
                    value={name}
                    onChange={setName}
                    placeholder="Jane Doe"
                    autoComplete="name"
                />
                <PhoneField look="auth" label="Phone (optional)" value={phone} onChange={setPhone} hint="So we can call you if that's quicker" />
                <label className="flex flex-col gap-1.5">
                    <span className="text-sm font-medium text-text/75">Anything else? (optional)</span>
                    <textarea
                        value={message}
                        onChange={e => setMessage(e.target.value)}
                        rows={3}
                        maxLength={2000}
                        placeholder="e.g. I changed my phone and can't remember the password"
                        className="rounded-xl bg-field px-4 py-3 outline-none placeholder:text-text/45 focus:ring-2 focus:ring-primary/40"
                    />
                </label>

                {(supportEmail || supportPhone) && (
                    <div className="flex flex-col gap-1.5 rounded-xl bg-pale px-4 py-3 text-sm text-text/65">
                        <span className="text-xs uppercase tracking-wider text-text/40">Or reach us directly</span>
                        {supportEmail && (
                            <a href={`mailto:${supportEmail}`} className="flex items-center gap-2 hover:text-primary">
                                <EnvelopeSimpleIcon size={15} /> {supportEmail}
                            </a>
                        )}
                        {supportPhone && (
                            <a href={`tel:${supportPhone.replace(/\s/g, "")}`} className="flex items-center gap-2 hover:text-primary">
                                <PhoneIcon size={15} /> {supportPhone}
                            </a>
                        )}
                    </div>
                )}
            </div>
        </Modal>
    )
}

export default ForgotPasswordModal
