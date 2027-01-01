import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { MapPinIcon } from "@phosphor-icons/react"
import Modal from "./Modal"
import RouterPin, { type Pin } from "./map/RouterPin"
import { routerApi, routerKeys, unwrap, useRouters } from "../api/routers"
import { notifyError, notifySuccess } from "../utils/notify"

/**
 * Asks for a router's exact location until it has one: whoever sets a
 * router up is standing next to it, so one tap is enough. Shows nothing
 * once the location is exact.
 */
const RouterLocationCard = ({ routerId }: { routerId?: number | null }) => {
    const queryClient = useQueryClient()
    const router = useRouters().data?.routers.find(r => r.id === routerId)
    const [open, setOpen] = useState(false)
    const [pin, setPin] = useState<Pin | null>(null)

    const save = useMutation({
        mutationFn: (p: Pin) => unwrap(routerApi.update(router!.id, {
            latitude: p.lat, longitude: p.lng, locationSource: p.source, locationAccuracy: p.accuracy,
        })),
        onSuccess: () => {
            notifySuccess("Location saved")
            setOpen(false)
            queryClient.invalidateQueries({ queryKey: routerKeys.list })
        },
        onError: (e: Error) => notifyError(e.message),
    })

    // `=== false`: a list kept from before the server sent this says nothing.
    if (!router || (router.locationExact !== false && !open)) return null

    return (
        <>
            <div className="flex flex-wrap items-center gap-3 rounded-xl bg-pale p-4">
                <span className="h-10 w-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <MapPinIcon size={20} weight="fill" />
                </span>
                <div className="min-w-0 flex-1 basis-48">
                    <p className="text-sm font-medium">Save this router's exact location</p>
                    <p className="text-xs text-text/50">Next to the router? Turn on your phone's location and NonyFi finds the spot.</p>
                </div>
                <button
                    type="button"
                    onClick={() => { setPin(null); setOpen(true) }}
                    className="h-10 px-4 rounded-lg bg-primary text-paper text-sm font-medium w-full sm:w-auto"
                >
                    Set location
                </button>
            </div>

            <Modal open={open} onClose={() => setOpen(false)} position="bottom">
                {open && (
                    <div className="flex flex-col gap-4 pb-1">
                        <div>
                            <h3 className="text-lg font-semibold">Where is {router.name}?</h3>
                            <p className="text-sm text-text/50">Used only to show this router on the map. Your phone isn't tracked.</p>
                        </div>
                        <RouterPin pin={pin} onChange={setPin} />
                        <div className="flex gap-3">
                            <button type="button" onClick={() => setOpen(false)} className="h-12 flex-1 rounded-lg bg-text/[0.06] text-text/70">Cancel</button>
                            <button
                                type="button"
                                disabled={!pin || save.isPending}
                                onClick={() => pin && save.mutate(pin)}
                                className="h-12 flex-[1.4] rounded-lg bg-primary text-paper font-medium disabled:opacity-60"
                            >
                                {save.isPending ? "Saving…" : "Save location"}
                            </button>
                        </div>
                    </div>
                )}
            </Modal>
        </>
    )
}

export default RouterLocationCard
