import { useEffect, useState } from "react"
import { Marker, useMap, useMapEvents } from "react-leaflet"
import { CrosshairIcon, MapPinIcon, TrashIcon } from "@phosphor-icons/react"
import BaseMap, { DEFAULT_CENTER, dotIcon } from "./base"
import { notifyError } from "../../utils/notify"

export interface LatLng {
    lat: number
    lng: number
}

const pin = dotIcon("var(--color-primary)", 22)

const ClickToPlace = ({ onPick }: { onPick: (p: LatLng) => void }) => {
    useMapEvents({ click: e => onPick({ lat: e.latlng.lat, lng: e.latlng.lng }) })
    return null
}

/** Pans to `to` whenever it changes (e.g. after "Use my location"). */
const FlyTo = ({ to }: { to: LatLng | null }) => {
    const map = useMap()
    useEffect(() => {
        if (to) map.flyTo([to.lat, to.lng], Math.max(map.getZoom(), 16), { duration: 0.6 })
    }, [to, map])
    return null
}

const round = (n: number) => Math.round(n * 1e6) / 1e6

/**
 * Pick a site on a map: tap the map or drag the pin, or use the device's
 * current position. `value` null = not placed.
 */
const LocationPicker = ({ value, onChange }: { value: LatLng | null; onChange: (v: LatLng | null) => void }) => {
    const [flyTarget, setFlyTarget] = useState<LatLng | null>(null)
    const [locating, setLocating] = useState(false)

    const set = (p: LatLng) => onChange({ lat: round(p.lat), lng: round(p.lng) })

    const useMyLocation = () => {
        if (!navigator.geolocation) return notifyError("This browser can't share its location.")
        setLocating(true)
        navigator.geolocation.getCurrentPosition(
            pos => {
                const p = { lat: pos.coords.latitude, lng: pos.coords.longitude }
                set(p)
                setFlyTarget(p)
                setLocating(false)
            },
            () => {
                notifyError("Couldn't get your location. Allow location access, or tap the map instead.")
                setLocating(false)
            },
            { enableHighAccuracy: true, timeout: 15_000 },
        )
    }

    return (
        <div className="flex flex-col gap-2">
            <div className="h-60 rounded-lg overflow-hidden bg-field">
                <BaseMap center={value ? [value.lat, value.lng] : DEFAULT_CENTER} zoom={value ? 16 : 12} className="h-full w-full">
                    <ClickToPlace onPick={set} />
                    <FlyTo to={flyTarget} />
                    {value && (
                        <Marker
                            position={[value.lat, value.lng]}
                            icon={pin}
                            draggable
                            eventHandlers={{ dragend: e => set(e.target.getLatLng()) }}
                        />
                    )}
                </BaseMap>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs text-text/50 min-w-0">
                    <MapPinIcon size={14} className="shrink-0" />
                    {value ? <span className="font-mono truncate">{value.lat.toFixed(5)}, {value.lng.toFixed(5)}</span> : "Tap the map to place the router"}
                </span>
                <div className="flex items-center gap-2">
                    {value && (
                        <button type="button" onClick={() => onChange(null)} className="flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs text-danger bg-danger/10 hover:bg-danger/15">
                            <TrashIcon size={14} /> Remove
                        </button>
                    )}
                    <button type="button" onClick={useMyLocation} disabled={locating} className="flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs bg-text/[0.06] hover:bg-text/10 disabled:opacity-60">
                        <CrosshairIcon size={14} /> {locating ? "Locating…" : "Use my location"}
                    </button>
                </div>
            </div>
        </div>
    )
}

export default LocationPicker
