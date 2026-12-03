import { toast } from "react-toastify"

/**
 * One place for user feedback: every server response is reported as a
 * toast, never as in-page status text. The toastId de-duplicates, so the
 * same message raised by the API client and by a page shows only once.
 */
export const notifyError = (msg?: string) => {
    const text = (msg || "Something went wrong. Please try again.").trim()
    toast.error(text, { toastId: `err:${text}` })
}

export const notifySuccess = (msg?: string) => {
    const text = (msg || "Done").trim()
    toast.success(text, { toastId: `ok:${text}` })
}

/** Capitalise server messages like "package created" for display. */
export const pretty = (msg?: string, fallback = "Done") => {
    const t = (msg || fallback).trim()
    return t.charAt(0).toUpperCase() + t.slice(1)
}
