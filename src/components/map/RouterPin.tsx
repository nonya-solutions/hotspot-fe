import { useEffect, useRef, useState } from "react"
import { CheckCircleIcon, CrosshairIcon, MapTrifoldIcon, WarningIcon } from "@phosphor-icons/react"
import PageBoundary from "../PageBoundary"
import Skeleton from "../Skeleton"
import { lazyPage } from "../../utils/lazyPage"
import { EXACT_WITHIN_M, locate, type LocateProblem } from "../../utils/locate"
import { isIOS } from "../../pwa/install"

const LocationPicker = lazyPage(() => import("./LocationPicker"))

export interface Pin {
    lat: number
    lng: number
    source: string
    /** Metres, for source "gps". */
    accuracy: number | null
}

/** Same rule as the server (api: modules/router/location.go). */
export const isExact = (p: Pin | null) =>
    !!p && (p.source === "map" || (p.source === "gps" && p.accuracy != null && p.accuracy <= EXACT_WITHIN_M))

const round = (n: number) => Math.round(n * 1e6) / 1e6

const PROBLEM: Record<LocateProblem, string> = {
    unsupported: "This browser can't share its location. Place the router on the map instead.",
    blocked: isIOS()
        ? "Location is off or blocked. In iPhone Settings → Privacy & Security → Location Services, turn it on and allow your browser (or NonyFi), then try again."
        : "Location is blocked for NonyFi. Tap the icon next to the web address, choose Permissions, allow Location, then try again.",
    off: "Your phone didn't give a location. Turn on Location in its settings, step outside or near a window, then try again.",
}

/**
 * Where a router is: measured by the phone next to it ("Use my location"),
 * or placed by hand on the map. `hint` shows while there is no pin.
 */
const RouterPin = ({ pin, onChange, hint }: { pin: Pin | null; onChange: (p: Pin | null) => void; hint?: string }) => {
    const [showMap, setShowMap] = useState(false)
    const [locating, setLocating] = useState(false)
    const [soFar, setSoFar] = useState<number | null>(null)
    const [problem, setProblem] = useState<LocateProblem | null>(null)
    const stop = useRef<() => void>(undefined)
    useEffect(() => () => stop.current?.(), [])

    const measure = () => {
        stop.current?.()
        setProblem(null)
        setSoFar(null)
        setLocating(true)
        stop.current = locate({
            onProgress: f => setSoFar(f.accuracy),
            onDone: f => {
                setLocating(false)
                setShowMap(true)
                onChange({ lat: round(f.lat), lng: round(f.lng), source: "gps", accuracy: Math.ceil(f.accuracy) })
            },
            onProblem: p => {
                setLocating(false)
                setProblem(p)
            },
        })
    }
    const placeByHand = (p: { lat: number; lng: number } | null) => {
        stop.current?.()
        setLocating(false)
        onChange(p && { ...p, source: "map", accuracy: null })
    }

    const exact = isExact(pin)
    const rough = pin?.source === "gps" && !exact

    return (
        <div className="flex flex-col gap-2.5">
            <button
                type="button"
                onClick={measure}
                disabled={locating}
                className="h-12 w-full rounded-lg bg-primary/10 text-primary text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-80"
            >
                <CrosshairIcon size={18} className={locating ? "animate-pulse" : ""} />
                {locating
                    ? soFar == null ? "Finding you…" : `Getting more exact… within ${Math.ceil(soFar)} m`
                    : pin?.source === "gps" ? "Measure again" : "Use my location"}
            </button>

            {problem ? (
                <p role="alert" className="flex gap-2 rounded-lg bg-danger/10 text-danger p-3 text-xs">
                    <WarningIcon size={16} className="shrink-0" /> {PROBLEM[problem]}
                </p>
            ) : rough ? (
                <p role="alert" className="flex gap-2 rounded-lg bg-orange-400/10 text-orange-500 p-3 text-xs">
                    <WarningIcon size={16} className="shrink-0" />
                    Only within {pin.accuracy} m, so not exact yet. Turn on GPS{isIOS() ? " and Precise Location" : " (high accuracy)"}, step near a window and
                    measure again, or move the pin on the map.
                </p>
            ) : (
                <p className="flex items-center gap-1.5 text-xs text-text/50">
                    {exact && <CheckCircleIcon size={15} weight="fill" className="text-primary shrink-0" />}
                    {exact
                        ? pin!.source === "gps" ? `Exact location, within ${pin!.accuracy} m.` : "Exact location, placed on the map."
                        : hint ?? "Stand next to the router with your phone's location turned on."}
                </p>
            )}

            <button type="button" onClick={() => setShowMap(m => !m)} className="self-start flex items-center gap-1.5 text-xs text-primary hover:underline">
                <MapTrifoldIcon size={14} /> {showMap ? "Hide map" : pin ? "Check or move it on the map" : "Not at the router? Place it on the map"}
            </button>
            {/* Leaflet needs a visible, sized box: mounted only when shown. */}
            {showMap && (
                <PageBoundary fallback={<Skeleton className="h-60" />}>
                    <LocationPicker value={pin} accuracy={pin?.source === "gps" ? pin.accuracy : null} onChange={placeByHand} />
                </PageBoundary>
            )}
        </div>
    )
}

export default RouterPin
