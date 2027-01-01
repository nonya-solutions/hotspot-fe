/** A position measured by this device. */
export interface Fix {
    lat: number
    lng: number
    /** The device's own error margin, in metres. */
    accuracy: number
}

/** Same limit as the server (api: modules/router/location.go). */
export const EXACT_WITHIN_M = 50

/** Good enough to stop early: as fine as a phone usually gets. */
const GOOD_M = 10
/** Keep improving for this long once there is a first position. */
const IMPROVE_MS = 15_000
/** Give up when there is no position at all. */
const GIVE_UP_MS = 30_000

export type LocateProblem = "unsupported" | "blocked" | "off"

/**
 * Measures where this device is. The first position a phone gives is often
 * a rough one from Wi-Fi or masts, hundreds of metres out, while GPS warms
 * up; so this keeps listening and ends with the best one. `onProgress` gets
 * each better position. Returns a function that stops it.
 */
export const locate = ({ onProgress, onDone, onProblem }: {
    onProgress: (f: Fix) => void
    onDone: (f: Fix) => void
    onProblem: (p: LocateProblem) => void
}) => {
    if (!("geolocation" in navigator)) {
        onProblem("unsupported")
        return () => {}
    }
    let best: Fix | null = null
    let improve: ReturnType<typeof setTimeout> | undefined
    let over = false

    const stop = () => {
        over = true
        navigator.geolocation.clearWatch(watch)
        clearTimeout(improve)
        clearTimeout(giveUp)
    }
    const finish = () => {
        if (over) return
        stop()
        if (best) onDone(best)
        else onProblem("off")
    }

    const watch = navigator.geolocation.watchPosition(
        ({ coords }) => {
            if (over) return
            clearTimeout(giveUp)
            if (!best || coords.accuracy < best.accuracy) {
                best = { lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy }
                onProgress(best)
            }
            improve ??= setTimeout(finish, IMPROVE_MS)
            if (best.accuracy <= GOOD_M) finish()
        },
        e => {
            if (over) return
            if (e.code === e.PERMISSION_DENIED) {
                stop()
                onProblem("blocked")
            }
            // "Unavailable" can pass while GPS warms up: the timers decide.
        },
        { enableHighAccuracy: true, maximumAge: 0 },
    )
    // The clock must not run out while the person reads the permission
    // question, so it is long; a refusal ends it at once.
    const giveUp = setTimeout(finish, GIVE_UP_MS)
    return stop
}
