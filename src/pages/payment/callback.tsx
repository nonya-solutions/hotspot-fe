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

        const txRef = searchParams.get("tx_ref") || searchParams.get("txRef")
        const returnUrl = searchParams.get("return") || "/admin/dashboard"

        if (!txRef) {
            setError("Missing transaction reference.")
            return
        }

        pollVerify(txRef, { intervalMs: 3000, maxAttempts: 20 })
            .then((res) => {
                const success = res.status === "successful"
                const target = `${decodeURIComponent(returnUrl)}?payment=${success ? "success" : "failed"}&tx_ref=${encodeURIComponent(txRef)}`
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
            <Loader loading color="#d8d8df">
                <p className="text-text/50">Verifying payment…</p>
            </Loader>
        </div>
    )
}

export default PaymentCallback