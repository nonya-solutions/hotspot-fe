import { useLayoutEffect, useRef } from "react"
import { useQuery } from "@tanstack/react-query"
import { Get, Post, type APIResponse } from "../api"

/**
 * Loads a page's data and hands each answer to `apply`.
 *
 * The last answer to the same question (same path and filters) is applied at
 * once, and a fresh one is fetched behind it, so `loading` is only true the
 * first time something is ever asked. An answer that arrives after the
 * filters have changed is never applied.
 *
 * With `body` it is a POST (the lists, which carry their filters).
 */
export const useKept = <T,>(path: string, apply: (data: T, total: number) => void, { body, enabled = true }: { body?: unknown; enabled?: boolean } = {}) => {
    const q = useQuery({
        queryKey: body === undefined ? ["page", path] : ["page", path, body],
        queryFn: async ({ signal }): Promise<APIResponse<T>> => {
            // A list is cancelled when its filters change, to free a slow link.
            const res = body === undefined ? await Get<T>(path) : await Post<T, unknown>(path, body, { signal })
            if (res.status >= 400) throw new Error(res.msg) // already shown by the API client
            return res
        },
        enabled,
    })

    const latest = useRef(apply)
    latest.current = apply
    // Before paint, so saved answers never flash an empty page first.
    useLayoutEffect(() => {
        if (q.data) latest.current(q.data.data, q.data.pagination?.total ?? 0)
    }, [q.data, q.dataUpdatedAt])

    return { loading: q.isLoading, reload: q.refetch }
}
