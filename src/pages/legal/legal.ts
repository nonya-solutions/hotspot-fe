import { useContact } from "../../api/platform"

/**
 * Facts the legal pages refer to. They come from the platform settings
 * the super admin manages (Platform policy → Contact / Legal); the values
 * here are only used until those load or when a setting is blank.
 */
export interface Legal {
    company: string
    product: string
    country: string
    address: string
    /** Where privacy and legal questions go; "" when none is configured. */
    email: string
    /** Display date, e.g. "2 December 2026". */
    updated: string
}

const FALLBACK: Legal = {
    company: "Nonya",
    product: "NonyFi",
    country: "Uganda",
    address: "",
    email: "",
    updated: "2 December 2026",
}

const formatDate = (iso: string) => {
    const d = new Date(`${iso}T00:00:00`)
    return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })
}

export const useLegal = (): Legal => {
    const c = useContact().data
    if (!c) return FALLBACK
    return {
        company: c["legal.companyName"] || FALLBACK.company,
        product: FALLBACK.product,
        country: c["legal.country"] || FALLBACK.country,
        address: c["legal.address"] || "",
        email: c["legal.email"] || c["contact.supportEmail"] || "",
        updated: c["legal.updated"] ? formatDate(c["legal.updated"]) : FALLBACK.updated,
    }
}
