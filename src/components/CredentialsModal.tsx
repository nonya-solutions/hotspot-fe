import { useState } from "react"
import { CheckIcon, CopyIcon, EnvelopeSimpleIcon, WhatsappLogoIcon, WarningIcon } from "@phosphor-icons/react"
import Modal from "./Modal"
import { whatsappLink } from "../api/agent"
import { notifySuccess } from "../utils/notify"

export interface Credentials {
    email: string
    password: string
    loginUrl: string
}

interface Props {
    open: boolean
    onClose: () => void
    credentials: Credentials | null
    name?: string
    phone?: string
    business?: string
    /** "queued" | "log" | "skipped" from the API. */
    emailState?: string
    emailMessage?: string
    reset?: boolean
}

/**
 * Shows a team member's generated sign-in details once, right after they
 * were created (or reset), with one-tap sharing: copy, WhatsApp (to their
 * number when known) or the email that was already sent. The password is
 * not stored anywhere readable, so closing this is final - "New sign-in
 * details" on the member issues another.
 */
const CredentialsModal = ({ open, onClose, credentials, name, phone, business, emailState, emailMessage, reset }: Props) => {
    const [copied, setCopied] = useState<string | null>(null)
    if (!credentials) return null

    const who = name ? name.split(" ")[0] : "there"
    const message =
        `Hi ${who}, ${reset ? "here are your new" : "you've been added to"} ${business ? `${business} on ` : ""}NonyFi${reset ? " sign-in details" : " as an agent"}.\n\n` +
        `Sign in: ${credentials.loginUrl}\n` +
        `Email: ${credentials.email}\n` +
        `Temporary password: ${credentials.password}\n\n` +
        `You'll choose your own password when you first sign in.`

    const copy = async (what: string, value: string) => {
        try {
            await navigator.clipboard.writeText(value)
            setCopied(what)
            notifySuccess("Copied")
            setTimeout(() => setCopied(c => (c === what ? null : c)), 1500)
        } catch {
            /* clipboard blocked: the text is selectable */
        }
    }

    const Row = ({ label, value, id, mono }: { label: string; value: string; id: string; mono?: boolean }) => (
        <div className="flex items-center justify-between gap-3 py-2.5">
            <div className="min-w-0">
                <p className="text-xs text-text/45">{label}</p>
                <p className={`text-sm truncate select-all ${mono ? "font-mono text-base tracking-wide font-semibold" : ""}`}>{value}</p>
            </div>
            <button
                type="button"
                onClick={() => copy(id, value)}
                className="h-9 w-9 shrink-0 flex items-center justify-center rounded-lg bg-text/[0.05] hover:bg-text/10"
                aria-label={`Copy ${label}`}
            >
                {copied === id ? <CheckIcon size={16} className="text-primary" /> : <CopyIcon size={16} />}
            </button>
        </div>
    )

    return (
        <Modal
            open={open}
            onClose={onClose}
            actions={
                <div className="flex gap-3 justify-end w-full">
                    <button type="button" onClick={onClose} className="h-11 px-5 rounded-lg bg-text/[0.04]">Done</button>
                </div>
            }
        >
            <div className="flex flex-col gap-4 p-1 w-full max-w-md">
                <div>
                    <h3 className="text-lg font-semibold">{reset ? "New sign-in details" : "Share sign-in details"}</h3>
                    <p className="text-sm text-text/50">
                        {name || credentials.email} can sign in with these. They'll set their own password the first time.
                    </p>
                </div>

                <div className="rounded-lg bg-pale px-4 divide-y divide-text/5">
                    <Row label="Sign-in page" value={credentials.loginUrl} id="url" />
                    <Row label="Email" value={credentials.email} id="email" />
                    <Row label="Temporary password" value={credentials.password} id="pw" mono />
                </div>

                <div className="grid grid-cols-2 gap-3">
                    <a
                        href={whatsappLink(message, phone)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-11 rounded-lg flex items-center justify-center gap-2 bg-[#25D366] text-[#06130d] font-medium"
                    >
                        <WhatsappLogoIcon size={18} weight="fill" /> WhatsApp
                    </a>
                    <button
                        type="button"
                        onClick={() => copy("all", message)}
                        className="h-11 rounded-lg flex items-center justify-center gap-2 bg-text/[0.06] hover:bg-text/10"
                    >
                        {copied === "all" ? <CheckIcon size={18} className="text-primary" /> : <CopyIcon size={18} />} Copy message
                    </button>
                </div>

                {emailState === "sent" && (
                    <p className="flex items-center gap-2 text-xs text-primary">
                        <EnvelopeSimpleIcon size={14} /> Emailed to {credentials.email}.
                    </p>
                )}
                {emailState === "pending" && (
                    <p className="flex items-center gap-2 text-xs text-text/55">
                        <EnvelopeSimpleIcon size={14} /> Still sending to {credentials.email}. Share the details above if it doesn't arrive.
                    </p>
                )}
                {emailState === "failed" && (
                    <p className="flex items-start gap-2 text-xs text-danger">
                        <WarningIcon size={14} className="mt-0.5 shrink-0" /> Email not sent. {emailMessage} Share the details above instead.
                    </p>
                )}
                {emailState === "log" && (
                    <p className="flex items-center gap-2 text-xs text-orange-400">
                        <WarningIcon size={14} /> Email isn't set up on the server yet, so nothing was emailed. Share the details above instead.
                    </p>
                )}
                <p className="text-xs text-text/40">
                    This password is shown only now. Lost it? Use “New sign-in details” on the member.
                </p>
            </div>
        </Modal>
    )
}

export default CredentialsModal
