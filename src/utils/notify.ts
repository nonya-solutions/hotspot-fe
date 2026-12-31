import { toast } from "react-toastify"

/**
 * One place for user feedback: every server response is reported as a
 * toast, never as in-page status text. The toastId de-duplicates, so the
 * same message raised by the API client and by a page shows only once.
 */
/**
 * The same outcome often arrives twice: from the page that is waiting on
 * it and as a live notification (bell). Whichever comes first is shown;
 * the same text again within a few seconds is dropped.
 */
const recent = new Map<string, number>()
const SAME_WINDOW_MS = 8_000
export const alreadyShown = (text?: string) => {
    const key = (text || "").trim().toLowerCase()
    if (!key) return false
    const now = Date.now()
    for (const [k, at] of recent) if (now - at > SAME_WINDOW_MS) recent.delete(k)
    if (recent.has(key)) return true
    recent.set(key, now)
    return false
}

/**
 * Browser-level failures arrive as technical text ("Failed to fetch",
 * "Load failed"); say what happened in plain words instead.
 */
const plainError = (msg: string) => {
    const low = msg.toLowerCase()
    if (/failed to fetch|load failed|networkerror|network error|network request failed/.test(low))
        return "We couldn't reach NonyFi. Check your internet connection and try again."
    if (/timeout|timed out|aborted/.test(low)) return "That took too long. Please try again."
    if (/unexpected token|json/.test(low)) return "Something went wrong on our side. Please try again."
    return msg
}

export const notifyError = (msg?: string) => {
    const text = plainError((msg || "Something went wrong. Please try again.").trim())
    if (alreadyShown(text)) return
    toast.error(text, { toastId: `err:${text}` })
}

/** For super admin tests: the provider's own words, not reworded, and
 *  on screen long enough to read. */
export const notifyExactError = (msg: string) => {
    const text = msg.trim()
    toast.error(text, { toastId: `err:${text}`, autoClose: 20_000, className: "break-words" })
}

export const notifySuccess = (msg?: string) => {
    const text = (msg || "Done").trim()
    if (alreadyShown(text)) return
    toast.success(text, { toastId: `ok:${text}` })
}

/** Capitalise server messages like "package created" for display. */
export const pretty = (msg?: string, fallback = "Done") => {
    const t = (msg || fallback).trim()
    return t.charAt(0).toUpperCase() + t.slice(1)
}

export const notifyWarning = (msg: string) => {
    const text = msg.trim()
    toast.warning(text, { toastId: `warn:${text}` })
}

export const notifyInfo = (msg: string) => {
    const text = msg.trim()
    toast.info(text, { toastId: `info:${text}` })
}

/**
 * One clear toast for what happened to an email the server tried to send
 * (status/message from the API: sent, failed, pending, log, skipped).
 */
export const notifyEmail = (status?: string, message?: string, to?: string) => {
    const who = to ? ` to ${to}` : ""
    switch (status) {
        case "sent":
            notifySuccess(`Invitation emailed${who}`)
            break
        case "failed":
            notifyError(`Email not sent${who}. ${message || ""} Share the details by WhatsApp or copy instead.`.replace(/\s+/g, " "))
            break
        case "pending":
            notifyInfo(`Still sending the email${who}. Share the details another way if it doesn't arrive.`)
            break
        case "log":
            notifyWarning("Email isn't switched on yet, so nothing was emailed. Share the details by WhatsApp or copy.")
            break
    }
}

/** Live "sms" event from the API: what happened to a voucher text. */
export interface SmsOutcome {
    id?: number
    kind?: string
    status: "sent" | "failed" | "retrying" | "log"
    to: string
    message: string
    environment?: string
}

/** One clear toast per text outcome (deduplicated per message and status). */
export const notifySms = (o: SmsOutcome) => {
    const key = `sms:${o.id ?? o.to}:${o.status}`
    const text = `${o.message} (${o.to})`
    switch (o.status) {
        case "sent":
            toast.success(text, { toastId: key })
            break
        case "failed":
            toast.error(text, { toastId: key, autoClose: 10_000 })
            break
        case "retrying":
            toast.info(text, { toastId: key })
            break
        case "log":
            toast.warning(text, { toastId: key })
            break
    }
}

/** Live "trial" event: a device started or ended a free trial. */
export const notifyTrial = (action: string, data: { message?: string; device?: string; routerId?: number }) => {
    const text = data.message || (action === "started" ? "Free trial started" : "Free trial ended")
    const key = `trial:${action}:${data.routerId ?? ""}:${data.device ?? ""}`
    if (action === "started") toast.info(text, { toastId: key })
    else toast(text, { toastId: key, type: "default" })
}
