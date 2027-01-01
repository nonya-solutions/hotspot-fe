import { useEffect, useRef } from "react"
import { Circle, Marker, useMap, useMapEvents } from "react-leaflet"
import { MapPinIcon, TrashIcon } from "@phosphor-icons/react"
import BaseMap, { DEFAULT_CENTER, dotIcon } from "./base"

export interface LatLng {
    lat: number
    lng: number
}

const pin = dotIcon("var(--color-primary)", 22)

const ClickToPlace = ({ onPick }: { onPick: (p: LatLng) => void }) => {
    useMapEvents({ click: e => onPick({ lat: e.latlng.lat, lng: e.latlng.lng }) })
    return null
}

/** Moves the map to a pin set from outside it (measured, or a place picked). */
const Follow = ({ value, own }: { value: LatLng | null; own: React.RefObject<LatLng | null> }) => {
    const map = useMap()
    const lat = value?.lat
    const lng = value?.lng
    useEffect(() => {
        if (lat == null || lng == null) return
        if (own.current?.lat === lat && own.current.lng === lng) return
        map.flyTo([lat, lng], Math.max(map.getZoom(), 17), { duration: 0.6 })
    }, [lat, lng, map, own])
    return null
}

const round = (n: number) => Math.round(n * 1e6) / 1e6

/**
 * Pick a site on a map: tap the map or drag the pin. `value` null = not
 * placed. `accuracy` (metres) draws how far off a measured pin may be.
 */
const LocationPicker = ({ value, accuracy, onChange }: {
    value: LatLng | null
    accuracy?: number | null
    onChange: (v: LatLng | null) => void
}) => {
    /** The last pin set on this map, which needs no moving to. */
    const own = useRef<LatLng | null>(value)

    const set = (p: LatLng) => {
        own.current = { lat: round(p.lat), lng: round(p.lng) }
        onChange(own.current)
    }

    return (
        <div className="flex flex-col gap-2">
            <div className="h-60 rounded-lg overflow-hidden bg-field">
                <BaseMap center={value ? [value.lat, value.lng] : DEFAULT_CENTER} zoom={value ? 17 : 12} className="h-full w-full">
                    <ClickToPlace onPick={set} />
                    <Follow value={value} own={own} />
                    {value && !!accuracy && (
                        <Circle
                            center={[value.lat, value.lng]}
                            radius={accuracy}
                            interactive={false}
                            pathOptions={{ color: "var(--color-primary)", weight: 1, fillOpacity: 0.12 }}
                        />
                    )}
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
                {value && (
                    <button type="button" onClick={() => onChange(null)} className="flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs text-danger bg-danger/10 hover:bg-danger/15">
                        <TrashIcon size={14} /> Remove
                    </button>
                )}
            </div>
        </div>
    )
}

export default LocationPicker
