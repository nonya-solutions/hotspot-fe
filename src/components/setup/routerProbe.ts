import { useEffect, useRef, useState } from "react"

/**
 * Checks, from the browser, whether the user's device can reach a new
 * MikroTik at its default address. An HTTPS page may only call a local
 * address over HTTP where the browser supports Local Network Access (Chrome
 * 142+) and the user allows it ("access devices on your local network").
 * Elsewhere (Safari, Firefox, older Chrome) the check is unavailable and the
 * guide falls back to asking the user.
 *
 * The request is no-cors: the response is opaque, but whether it resolves at
 * all says whether something answered at 192.168.88.1.
 */

export const ROUTER_URL = "http://192.168.88.1"

/** granted / prompt / denied: Local Network Access state; unsupported: no automatic check. */
export type Support = "granted" | "prompt" | "denied" | "unsupported"

const permissionNames = ["local-network-access", "local-network"]

export const checkSupport = async (): Promise<Support> => {
    // The dev server is plain HTTP: no mixed-content block, nothing to ask.
    if (location.protocol === "http:") return "granted"
    for (const name of permissionNames) {
        try {
            const s = await navigator.permissions.query({ name } as unknown as PermissionDescriptor)
            return s.state
        } catch {
            // Not a known permission in this browser: try the next name.
        }
    }
    return "unsupported"
}

/** True if something answered at the router's address within `ms`. */
export const probeRouter = async (ms = 2500): Promise<boolean> => {
    const ctl = new AbortController()
    const t = setTimeout(() => ctl.abort(), ms)
    try {
        await fetch(`${ROUTER_URL}/?nonyfi-check=${Date.now()}`, {
            mode: "no-cors",
            cache: "no-store",
            signal: ctl.signal,
            // Marks the request as local, so Chrome asks for permission and
            // exempts it from the mixed-content block.
            targetAddressSpace: "local",
        } as RequestInit)
        return true
    } catch {
        return false
    } finally {
        clearTimeout(t)
    }
}

export interface RouterWatch {
    support: Support | null
    /** null until the first check finishes. */
    up: boolean | null
    /** Seen reachable, then unreachable (it is restarting or was unplugged). */
    wentDown: boolean
    /** Seen going down and then answering again. */
    cameBack: boolean
}

/** Polls the router's address while `on`: every 3s while up, 2s while down. */
export const useRouterWatch = (on: boolean): RouterWatch => {
    const [support, setSupport] = useState<Support | null>(null)
    const [up, setUp] = useState<boolean | null>(null)
    const [wentDown, setWentDown] = useState(false)
    const [cameBack, setCameBack] = useState(false)
    const last = useRef<boolean | null>(null)
    const down = useRef(false)

    useEffect(() => {
        let live = true
        checkSupport().then(s => live && setSupport(s))
        return () => {
            live = false
        }
    }, [])

    useEffect(() => {
        if (!on) {
            // A new watch starts clean.
            last.current = null
            down.current = false
            setUp(null)
            setWentDown(false)
            setCameBack(false)
            return
        }
        if (!support || support === "unsupported" || support === "denied") return
        let stop = false
        let timer: ReturnType<typeof setTimeout>
        const tick = async () => {
            const ok = await probeRouter()
            if (stop) return
            if (last.current === true && !ok) {
                down.current = true
                setWentDown(true)
            }
            if (down.current && ok) setCameBack(true)
            last.current = ok
            setUp(ok)
            // The permission state may have changed after the prompt.
            if (support === "prompt") checkSupport().then(s => !stop && s !== support && setSupport(s))
            timer = setTimeout(tick, ok ? 3000 : 2000)
        }
        timer = setTimeout(tick, 0)
        return () => {
            stop = true
            clearTimeout(timer)
        }
    }, [on, support])

    return { support, up, wentDown, cameBack }
}

/**
 * Copies `text` synchronously (so a window can still be opened in the same
 * click), falling back to the async clipboard API. True if it copied.
 */
export const copyNow = (text: string): boolean => {
    const ta = document.createElement("textarea")
    ta.value = text
    ta.setAttribute("readonly", "")
    ta.style.position = "fixed"
    ta.style.opacity = "0"
    document.body.appendChild(ta)
    ta.select()
    ta.setSelectionRange(0, text.length)
    let ok = false
    try {
        ok = document.execCommand("copy")
    } catch {
        ok = false
    }
    ta.remove()
    if (!ok) navigator.clipboard?.writeText(text).catch(() => undefined)
    return ok || Boolean(navigator.clipboard)
}
