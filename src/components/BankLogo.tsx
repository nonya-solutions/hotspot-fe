import { useState } from "react"

/**
 * Logos for banks and mobile-money networks, served from /public/banks
 * (no third-party requests). Each logo is fitted inside a square tile
 * with padding and object-contain, so wide wordmarks (e.g. Equity) are
 * letterboxed rather than stretched. Institutions without a usable logo
 * get a monogram in their brand colour.
 */

export interface Institution {
    name: string
    short: string
    color: string
    /** File in /public/banks, if we have one. */
    logo?: string
    /** Tile background behind the logo. */
    tile?: string
}

export const BANKS: Institution[] = [
    { name: "Stanbic Bank", short: "SB", color: "#0033A1", logo: "stanbic.png" },
    { name: "Centenary Bank", short: "CB", color: "#1C5FAE", logo: "centenary.png" },
    { name: "Absa Bank", short: "A", color: "#DC0032", logo: "absa.png" },
    { name: "Standard Chartered", short: "SC", color: "#0072AA", logo: "stanchart.png" },
    { name: "Equity Bank", short: "EB", color: "#A32A29", logo: "equity.png" },
    { name: "dfcu Bank", short: "df", color: "#F7941D", logo: "dfcu.png" },
    { name: "Housing Finance", short: "HF", color: "#00843D" },
    { name: "DTB", short: "DTB", color: "#E31E24" },
]

export const NETWORKS: Institution[] = [
    { name: "MTN Mobile Money", short: "MTN", color: "#FFCB05", logo: "mtn.svg", tile: "#FFCB05" },
    { name: "Airtel Money", short: "A", color: "#E40000", logo: "airtel.png" },
]

const ALL = [...BANKS, ...NETWORKS]

export const findInstitution = (name?: string) => ALL.find(i => i.name === name)

/** MTN / Airtel Uganda by prefix, from an E.164 number (+256...). */
export const networkForPhone = (e164?: string): Institution | undefined => {
    const n = (e164 ?? "").replace(/\D/g, "").replace(/^256/, "")
    if (/^(77|78|76|39)/.test(n)) return NETWORKS[0]
    if (/^(70|75|74|20)/.test(n)) return NETWORKS[1]
    return undefined
}

const BankLogo = ({ name, institution, size = 24 }: { name?: string; institution?: Institution; size?: number }) => {
    const inst = institution ?? findInstitution(name)
    const [failed, setFailed] = useState(false)
    const box = { width: size, height: size }
    const radius = Math.max(4, Math.round(size * 0.22))

    if (inst?.logo && !failed) {
        return (
            <span
                style={{ ...box, borderRadius: radius, background: inst.tile ?? "#fff", padding: Math.max(2, Math.round(size * 0.12)) }}
                className="shrink-0 inline-flex items-center justify-center overflow-hidden ring-1 ring-black/5"
            >
                <img
                    src={`/banks/${inst.logo}`}
                    alt={inst.name}
                    loading="lazy"
                    draggable={false}
                    className="block max-w-full max-h-full w-auto h-auto object-contain"
                    onError={() => setFailed(true)}
                />
            </span>
        )
    }

    return (
        <span
            style={{ ...box, borderRadius: radius, background: inst?.color, fontSize: Math.max(8, Math.round(size * (inst && inst.short.length > 2 ? 0.3 : 0.38))) }}
            className={`shrink-0 inline-flex items-center justify-center font-bold leading-none ${inst ? "text-white" : "bg-text/10 text-text/60"}`}
        >
            {inst?.short ?? (name ?? "?").slice(0, 2).toUpperCase()}
        </span>
    )
}

export default BankLogo
