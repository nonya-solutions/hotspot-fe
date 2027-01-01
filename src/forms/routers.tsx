import { useEffect, useState } from "react"
import { MapTrifoldIcon } from "@phosphor-icons/react"
import Modal from "../components/Modal"
import Switch from "../components/Switch"
import { RouterListItem, RouterUpdate } from "../api/routers"
import PageBoundary from "../components/PageBoundary"
import PlaceSearch from "../components/map/PlaceSearch"
import { lazyPage } from "../utils/lazyPage"

const LocationPicker = lazyPage(() => import("../components/map/LocationPicker"))

/**
 * Edit a router's details. Fields match PUT /router/:id exactly. Creating
 * a router is a different flow (name -> run the connect command), see
 * components/AddRouterFlow. Credentials are never entered here: the
 * backend provisions and rotates its own API user on the router.
 */
export interface RouterFormModalProps {
    open: boolean
    onClose: () => void
    onSubmit: (values: Required<RouterUpdate>) => void
    initialValue: RouterListItem | null
    saving?: boolean
}

const labelClass = "text-sm text-text/60 mb-1 block"
const fieldWrapClass = "bg-field rounded-lg h-12 flex items-center w-full focus-within:ring-2 focus-within:ring-primary/30"
const inputClass = "bg-transparent outline-none w-full h-full px-4"

const TextField = ({ label, value, onChange, placeholder }: {
    label: string; value: string; onChange: (v: string) => void; placeholder?: string
}) => (
    <div className="flex-1 min-w-0">
        <label className={labelClass}>{label}</label>
        <div className={fieldWrapClass}>
            <input className={inputClass} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} />
        </div>
    </div>
)

const empty: Required<RouterUpdate> = {
    name: "", brand: "MikroTik", model: "", location: "", notes: "", isActive: true,
    latitude: null, longitude: null, clearCoordinates: false,
}

const RouterFormModal = ({ open, onClose, onSubmit, initialValue, saving }: RouterFormModalProps) => {
    const [form, setForm] = useState<Required<RouterUpdate>>(empty)
    const [showMap, setShowMap] = useState(false)

    useEffect(() => {
        if (open) setShowMap(false)
        if (open && initialValue) {
            setForm({
                name: initialValue.name,
                brand: initialValue.brand || "MikroTik",
                model: initialValue.model,
                location: initialValue.location,
                notes: initialValue.notes,
                isActive: initialValue.isActive,
                latitude: initialValue.latitude ?? null,
                longitude: initialValue.longitude ?? null,
                clearCoordinates: false,
            })
        }
    }, [open, initialValue])

    const update = <K extends keyof RouterUpdate>(key: K, value: Required<RouterUpdate>[K]) =>
        setForm(prev => ({ ...prev, [key]: value }))

    return (
        <Modal
            open={open}
            onClose={onClose}
            position="right"
            actions={
                <div className="flex gap-3 justify-end w-full">
                    <button type="button" onClick={onClose} className="h-11 px-5 rounded-lg text-text/70 bg-text/[0.04]">
                        Cancel
                    </button>
                    <button
                        type="button"
                        disabled={saving || form.name.trim().length < 3}
                        onClick={() => onSubmit({ ...form, name: form.name.trim() })}
                        className="h-11 px-5 rounded-lg bg-primary text-paper disabled:opacity-60"
                    >
                        {saving ? "Saving…" : "Save changes"}
                    </button>
                </div>
            }
        >
            <div className="flex flex-col gap-4 p-1">
                <div>
                    <h3 className="text-lg font-semibold">Edit router</h3>
                    <p className="text-sm text-text/40">Update how this router appears across the dashboard</p>
                </div>

                <TextField label="Name" value={form.name} onChange={v => update("name", v)} placeholder="e.g. Kansanga Branch" />
                <p className="text-xs text-text/40 -mt-2">Changing the name also changes the login page's address, e.g. Kawempe becomes kawempe.lan.</p>

                <div className="flex flex-col gap-2">
                    <label className={labelClass + " !mb-0"}>Location</label>
                    <PlaceSearch
                        value={form.location}
                        placeholder="Search a place, e.g. Kisasi"
                        // Typed by hand: the old pin no longer matches; the
                        // server pins the closest match when you save.
                        onType={v => setForm(prev => ({ ...prev, location: v, latitude: null, longitude: null, clearCoordinates: false }))}
                        onPick={p => setForm(prev => ({
                            ...prev,
                            location: p.detail ? `${p.label}, ${p.detail.split(", ")[0]}` : p.label,
                            latitude: p.lat,
                            longitude: p.lng,
                            clearCoordinates: false,
                        }))}
                    />
                    {(() => {
                        const pinned = form.latitude != null && form.longitude != null
                        return (
                            <>
                                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                    <span className="text-text/50">
                                        {pinned
                                            ? "Placed on the map."
                                            : form.location.trim()
                                                ? "We'll place it at the closest match when you save."
                                                : "Pick a suggestion to place it on the map."}
                                    </span>
                                    <button type="button" onClick={() => setShowMap(m => !m)} className="flex items-center gap-1.5 text-primary hover:underline">
                                        <MapTrifoldIcon size={14} /> {showMap ? "Hide map" : pinned ? "Adjust on map" : "Place on map"}
                                    </button>
                                </div>
                                {/* Leaflet needs a visible, sized box: mounted only when shown. */}
                                {open && showMap && (
                                    <PageBoundary><LocationPicker
                                        value={pinned ? { lat: form.latitude!, lng: form.longitude! } : null}
                                        onChange={p => setForm(prev => ({
                                            ...prev,
                                            latitude: p?.lat ?? null,
                                            longitude: p?.lng ?? null,
                                            clearCoordinates: p === null,
                                        }))}
                                    /></PageBoundary>
                                )}
                            </>
                        )
                    })()}
                </div>

                <div>
                    <label className={labelClass}>Notes</label>
                    <textarea
                        className="bg-field rounded-lg w-full min-h-24 p-4 outline-none focus:ring-2 focus:ring-primary/30"
                        value={form.notes}
                        onChange={e => update("notes", e.target.value)}
                        placeholder="Anything the team should know about this site"
                    />
                </div>

                <div className="flex items-center justify-between bg-pale rounded-lg h-14 px-4">
                    <div>
                        <p className="text-sm font-medium">Active</p>
                        <p className="text-xs text-text/40">Inactive routers keep their history but stop taking new vouchers</p>
                    </div>
                    <Switch checked={form.isActive} onChange={v => update("isActive", v)} />
                </div>
            </div>
        </Modal>
    )
}

export default RouterFormModal
