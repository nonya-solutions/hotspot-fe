import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { platformApi, platformKeys } from "../api/platform"
import { copyNow } from "./setup/routerProbe"
import { notifyError, notifySuccess } from "../utils/notify"
import { masked, noFill } from "../utils/noFill"

/**
 * The key that locks saved keys and router passwords. It can be shown, to
 * keep a copy, and an older one entered after restoring a backup on a
 * server with a different key. Both ask who you are first.
 */
const SecretKey = () => {
    const qc = useQueryClient()
    const { data } = useQuery({ queryKey: platformKeys.secretKey, queryFn: platformApi.secretKey })
    const [key, setKey] = useState("")
    const [entering, setEntering] = useState(false)
    const [old, setOld] = useState("")

    const show = useMutation({
        mutationFn: platformApi.showSecretKey,
        onSuccess: r => setKey(r.key),
        onError: (e: Error) => notifyError(e.message),
    })
    const unlock = useMutation({
        mutationFn: () => platformApi.unlockSecrets(old.trim()),
        onSuccess: r => {
            notifySuccess(r.message)
            setOld("")
            setEntering(false)
            qc.invalidateQueries({ queryKey: ["platform"] })
        },
        onError: (e: Error) => notifyError(e.message),
    })

    const locked = data ? data.locked.settings + data.locked.smsProviders + data.locked.routers + data.locked.pppoe : 0
    const copy = () => copyNow(key) ? notifySuccess("Secret key copied") : notifyError("Couldn't copy. Select the key instead.")
    const plain = "h-10 px-4 rounded-lg text-sm bg-text/[0.06] disabled:opacity-40"

    return (
        <section className="rounded-xl bg-pale p-4 flex flex-col gap-4">
            <div>
                <p className="font-medium">Secret key</p>
                <p className="text-xs text-text/50 max-w-xl">
                    Locks the keys saved here and your routers' passwords. Backups don't include it, so keep a copy in a password manager.
                    Without it, a restored backup can't open them.
                </p>
            </div>

            {data && !data.ready && (
                <p className="rounded-lg bg-danger/10 px-4 py-3 text-sm text-danger">The server has no valid ROUTER_SECRET_KEY, so keys can't be saved.</p>
            )}
            {data?.ready && locked > 0 && (
                <p className="rounded-lg bg-orange-400/10 px-4 py-3 text-sm text-orange-400">
                    {locked} saved {locked === 1 ? "value was" : "values were"} locked with a different key and can't be used. Enter that older key to bring {locked === 1 ? "it" : "them"} back.
                </p>
            )}

            {key && <p className="rounded-lg bg-field px-4 py-3 font-mono text-sm break-all select-all">{key}</p>}

            <div className="flex flex-wrap gap-2">
                {key ? (
                    <>
                        <button type="button" onClick={copy} className="h-10 px-4 rounded-lg text-sm bg-primary text-paper">Copy</button>
                        <button type="button" onClick={() => { setKey(""); show.reset() }} className={plain}>Hide</button>
                    </>
                ) : (
                    <button type="button" onClick={() => show.mutate()} disabled={!data?.ready || show.isPending} className={plain}>
                        {show.isPending ? "Opening…" : "Show key"}
                    </button>
                )}
                {!entering && (
                    <button type="button" onClick={() => setEntering(true)} disabled={!data?.ready || locked === 0} className={plain}>Enter an older key</button>
                )}
            </div>
            {data?.ready && locked === 0 && <p className="text-xs text-text/50">Everything saved opens with this key, so no older key is needed.</p>}

            {entering && (
                <form className="flex flex-col sm:flex-row gap-2" onSubmit={e => { e.preventDefault(); if (!unlock.isPending) unlock.mutate() }}>
                    <input
                        {...noFill}
                        aria-label="Older secret key"
                        placeholder="Older secret key"
                        className={`bg-field rounded-lg h-11 flex-1 min-w-0 px-3 text-sm outline-none focus:ring-2 focus:ring-primary/30 ${masked}`}
                        value={old}
                        onChange={e => setOld(e.target.value)}
                    />
                    <button type="submit" disabled={!old.trim() || unlock.isPending} className="h-11 px-5 rounded-lg bg-primary text-paper text-sm disabled:opacity-40">
                        {unlock.isPending ? "Unlocking…" : "Unlock"}
                    </button>
                    <button type="button" onClick={() => { setOld(""); setEntering(false) }} disabled={unlock.isPending} className="h-11 px-4 rounded-lg text-sm bg-text/[0.06]">Cancel</button>
                </form>
            )}
        </section>
    )
}

export default SecretKey
