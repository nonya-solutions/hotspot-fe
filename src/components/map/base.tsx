import { ReactNode } from "react"
import L from "leaflet"
import { MapContainer, TileLayer } from "react-leaflet"
import "leaflet/dist/leaflet.css"
import { useTheme } from "../../utils/theme"

/** Kampala: where the map opens when there is nothing to show yet. */
export const DEFAULT_CENTER: [number, number] = [0.3476, 32.5825]

/**
 * A round pin drawn in CSS. Leaflet's default marker images don't survive
 * bundling, and a dot can take any status colour.
 */
export const dotIcon = (color: string, size = 18, ring = "rgba(255,255,255,.95)") =>
    L.divIcon({
        className: "",
        html: `<span style="display:block;width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:3px solid ${ring};box-shadow:0 1px 4px rgba(0,0,0,.35)"></span>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
        popupAnchor: [0, -size / 2],
    })

/**
 * Leaflet map with OpenStreetMap tiles. In dark mode the tiles are
 * inverted (index.css: .map-dark) so the map doesn't glare. `isolate`
 * keeps Leaflet's z-indexes inside the map (it sits in modals too).
 */
const BaseMap = ({ center = DEFAULT_CENTER, zoom = 12, className = "", children }: {
    center?: [number, number]
    zoom?: number
    className?: string
    children?: ReactNode
}) => {
    const theme = useTheme(s => s.theme)
    return (
        <MapContainer
            center={center}
            zoom={zoom}
            scrollWheelZoom
            className={`isolate z-0 rounded-lg ${theme === "dark" ? "map-dark" : ""} ${className}`}
        >
            <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                maxZoom={19}
            />
            {children}
        </MapContainer>
    )
}

export default BaseMap
