import { toE164 } from "../api/payment"
import { useAuthStore } from "../store/auth"

/**
 * Whether the signed-in person still has to give us a phone number. Codes
 * and alerts may go there. A session saved before the API sent phones has
 * none at all (undefined): it is known after the next token renewal.
 *
 * Only the shape is checked here: every dashboard page needs this, and the
 * full check (made when a number is typed, and by the API) comes with 100 KB
 * of country data.
 */
export const useNeedsPhone = () =>
    useAuthStore(s => Boolean(s.token && s.user && !s.home && !s.user.mustChangePassword && s.user.phone !== undefined && !/^\+[1-9]\d{7,14}$/.test(toE164(s.user.phone))))
