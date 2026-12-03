import { useEffect, useRef, useState } from "react"
import { useNavigate, useSearchParams } from "react-router"
import Loader from "../../components/Loader"
import { pollVerify } from "../../api/payment"

const PaymentCallback = () => {
    const navigate = useNavigate()
    const [searchParams] = useSearchParams()
    const [error, setError] = useState("")
    const hasRun = useRef(false)

    useEffect(() => {
        if (hasRun.current) return
        hasRun.current = true

        // Redirect mode (VITE_PAYMENT_CHECKOUT_MODE=redirect): the provider
        // sends the payer back here, with tx_ref (Flutterwave) or our
        // reference; the dialog stored where to return to.
        let pending: { reference?: string; returnPath?: string } = {}
        try { pending = JSON.parse(sessionStorage.getItem("pendingPayment") || "{}") } catch { /* ignore */ }
        sessionStorage.removeItem("pendingPayment")
        const txRef = searchParams.get("reference") || searchParams.get("tx_ref") || searchParams.get("txRef") || pending.reference
        const returnUrl = searchParams.get("return") || pending.returnPath || "/admin/dashboard"

        if (!txRef) {
            setError("Missing transaction reference.")
            return
        }

        pollVerify(txRef)
            .then((res) => {
                const success = res.status === "successful"
                const target = `${decodeURIComponent(returnUrl)}?payment=${success ? "success" : "failed"}&reference=${encodeURIComponent(txRef)}`
                navigate(target, { replace: true })
            })
            .catch(() => {
                setError("Could not verify payment.")
            })
    }, [navigate, searchParams])

    if (error) {
        return (
            <div className="flex flex-col items-center justify-center h-screen gap-3">
                <p className="text-danger">{error}</p>
                <button className="underline" onClick={() => navigate("/admin/dashboard", { replace: true })}>
                    Back to app
                </button>
            </div>
        )
    }

    return (
        <div className="flex items-center justify-center h-screen">
            <Loader loading>
                <p className="text-text/50">Verifying payment…</p>
            </Loader>
        </div>
    )
}

export default PaymentCallback