import { create } from "zustand"

/**
 * "Confirm it's you" for sensitive actions. The API answers 428 to them;
 * the HTTP client (api/index.ts) then calls askConfirm, which opens
 * components/ConfirmIdentity, and repeats the request with the one-time
 * token it returns. Pages need no code of their own for this.
 */

/** How this account can confirm (from the API). */
export interface ConfirmMethods {
    password: boolean
    google: boolean
}

interface Prompt {
    methods: ConfirmMethods
    /** The one-time token, or null when the user cancelled. */
    done: (token: string | null) => void
}

export const useConfirmPrompt = create<{ prompt: Prompt | null }>()(() => ({ prompt: null }))

// One prompt at a time: a second action waits for the first to finish.
let last: Promise<unknown> = Promise.resolve()

export const askConfirm = (methods: ConfirmMethods): Promise<string | null> => {
    const next = last.then(() => new Promise<string | null>(resolve => {
        useConfirmPrompt.setState({
            prompt: {
                methods,
                done: token => {
                    useConfirmPrompt.setState({ prompt: null })
                    resolve(token)
                },
            },
        })
    }))
    last = next
    return next
}

/** Closes an open prompt as cancelled (sign-out). */
export const cancelConfirm = () => useConfirmPrompt.getState().prompt?.done(null)
