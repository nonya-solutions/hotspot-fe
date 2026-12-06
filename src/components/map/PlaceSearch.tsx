import { useEffect, useRef, useState } from "react"
import { MagnifyingGlassIcon, MapPinIcon } from "@phosphor-icons/react"

export interface Place {
    label: string
    detail: string
    lat: number
    lng: number
}

interface PhotonFeature {
    geometry: { coordinates: [number, number] }
    properties: Record<string, string | undefined>
}

/**
 * Place search with suggestions, from Photon (OpenStreetMap search built
 * for type-ahead). Biased towards Kampala, like the server's lookup.
 */
const searchPlaces = async (q: string, signal: AbortSignal): Promise<Place[]> => {
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=6&lat=0.3476&lon=32.5825&lang=en`
    const res = await fetch(url, { signal })
    if (!res.ok) return []
    const data = (await res.json()) as { features?: PhotonFeature[] }
    const seen = new Set<string>()
    return (data.features ?? []).flatMap(f => {
        const p = f.properties
        const label = p.name || [p.housenumber, p.street].filter(Boolean).join(" ") || p.city || ""
        const detail = [p.district, p.city, p.county, p.state, p.country]
            .filter((v, i, a): v is string => Boolean(v) && v !== label && a.indexOf(v) === i)
            .join(", ")
        const key = `${label}|${detail}`
        if (!label || seen.has(key)) return []
        seen.add(key)
        return [{ label, detail, lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0] }]
    })
}

/**
 * Location text field that suggests real places as you type. Picking one
 * sets the text and the coordinates; typing without picking leaves the
 * coordinates to the server (closest match on save).
 */
const PlaceSearch = ({ value, onType, onPick, placeholder }: {
    value: string
    onType: (text: string) => void
    onPick: (p: Place) => void
    placeholder?: string
}) => {
    const [results, setResults] = useState<Place[]>([])
    const [open, setOpen] = useState(false)
    const [active, setActive] = useState(-1)
    const [loading, setLoading] = useState(false)
    const typed = useRef(false)
    const box = useRef<HTMLDivElement>(null)

    useEffect(() => {
        const q = value.trim()
        if (!typed.current || q.length < 3) {
            setResults([])
            return
        }
        const ctrl = new AbortController()
        const t = setTimeout(async () => {
            setLoading(true)
            try {
                const r = await searchPlaces(q, ctrl.signal)
                setResults(r)
                setActive(-1)
                setOpen(true)
            } catch {
                /* aborted or offline: keep the typed text */
            } finally {
                setLoading(false)
            }
        }, 300)
        return () => { clearTimeout(t); ctrl.abort() }
    }, [value])

    useEffect(() => {
        const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false) }
        document.addEventListener("mousedown", close)
        return () => document.removeEventListener("mousedown", close)
    }, [])

    const pick = (p: Place) => {
        typed.current = false
        setOpen(false)
        setResults([])
        onPick(p)
    }

    return (
        <div className="relative" ref={box}>
            <div className="bg-field rounded-lg h-12 flex items-center w-full gap-2 px-4 focus-within:ring-2 focus-within:ring-primary/30">
                <MagnifyingGlassIcon size={16} className="text-text/40 shrink-0" />
                <input
                    className="bg-transparent outline-none w-full h-full"
                    value={value}
                    placeholder={placeholder}
                    autoComplete="off"
                    role="combobox"
                    aria-expanded={open && results.length > 0}
                    aria-autocomplete="list"
                    onFocus={() => results.length && setOpen(true)}
                    onChange={e => { typed.current = true; onType(e.target.value) }}
                    onKeyDown={e => {
                        if (!open || !results.length) return
                        if (e.key === "ArrowDown") { e.preventDefault(); setActive(i => Math.min(i + 1, results.length - 1)) }
                        else if (e.key === "ArrowUp") { e.preventDefault(); setActive(i => Math.max(i - 1, 0)) }
                        else if (e.key === "Enter" && active >= 0) { e.preventDefault(); pick(results[active]!) }
                        else if (e.key === "Escape") setOpen(false)
                    }}
                />
                {loading && <span className="h-3.5 w-3.5 rounded-full border-2 border-text/20 border-t-primary animate-spin shrink-0" aria-hidden />}
            </div>

            {open && results.length > 0 && (
                <ul role="listbox" className="absolute left-0 right-0 top-[calc(100%+4px)] z-20 max-h-72 overflow-y-auto rounded-lg bg-overlay shadow-lg ring-1 ring-text/10 py-1">
                    {results.map((r, i) => (
                        <li key={`${r.label}-${r.lat}-${r.lng}`} role="option" aria-selected={i === active}>
                            <button
                                type="button"
                                onMouseDown={e => e.preventDefault()}
                                onClick={() => pick(r)}
                                className={`w-full flex items-start gap-3 px-3 py-2.5 text-left transition-colors ${i === active ? "bg-text/[0.06]" : "hover:bg-text/[0.04]"}`}
                            >
                                <MapPinIcon size={16} className="text-primary mt-0.5 shrink-0" />
                                <span className="min-w-0">
                                    <span className="block text-sm truncate">{r.label}</span>
                                    {r.detail && <span className="block text-xs text-text/50 truncate">{r.detail}</span>}
                                </span>
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    )
}

export default PlaceSearch
