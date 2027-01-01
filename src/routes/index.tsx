import { Route, Routes } from "react-router"
import NotFound from "../pages/base/NotFound"
import Layout, { AdminShell } from "../components/Layout"
import PageBoundary from "../components/PageBoundary"
import { SUPER_ADMIN } from "../components/roles"
import { AGENT_ROLE } from "../api/agent"
import { useAuthStore } from "../store/auth"
import { lazyPage } from "../utils/lazyPage"
import Index from "../pages/Index"
import VisitBar from "../components/VisitBar"

const auth = lazyPage(() => import("./auth"))
const admin = lazyPage(() => import("./admin"))
const Landing = lazyPage(() => import("../pages/Landing"))
const PaymentCallback = lazyPage(() => import("../pages/payment/callback"))
const Super = lazyPage(() => import("./super"))
const Agent = lazyPage(() => import("./agent"))
const Terms = lazyPage(() => import("../pages/legal/terms"))
const Privacy = lazyPage(() => import("../pages/legal/privacy"))
const PhoneGate = lazyPage(() => import("../components/PhoneGate"))
const Remote = lazyPage(() => import("../pages/remote"))
const Pay = lazyPage(() => import("../pages/pay"))

// The section being opened starts downloading at once, its parts side by
// side, instead of one after the other as the screen builds up.
const start = () => {
    const { token, user } = useAuthStore.getState()
    let section = window.location.pathname.split("/")[1]
    if (section === "app") section = !token ? "auth" : user?.role === SUPER_ADMIN ? "super" : user?.role === AGENT_ROLE ? "agent" : "admin"
    if (section === "auth") auth.preload()
    if (section === "super") Super.preload()
    if (section === "agent") Agent.preload()
    if (section === "admin" && token) {
        AdminShell.preload()
        admin.preload()
    }
}
start()

const Home = () => {
    const signedIn = useAuthStore(s => Boolean(s.token))



    return (

        <Layout>
            <Routes>
                <Route path="/" Component={Landing} />
                <Route path="/app" Component={Index} />
                <Route path="/payment/callback" Component={PaymentCallback} />
                <Route path="/pay/:key" Component={Pay} />
                <Route path="/terms" Component={Terms} />
                <Route path="/privacy" Component={Privacy} />
                <Route path="/auth/*" Component={auth} />
                <Route path="/admin/*" Component={admin} />
                <Route path="/super/*" Component={Super} />
                <Route path="/agent/*" Component={Agent} />
                <Route path="/remote" Component={Remote} />
                <Route path="/*" Component={NotFound} />
            </Routes>
            {signedIn && <PageBoundary quiet><PhoneGate /></PageBoundary>}
            <VisitBar />
        </Layout>
    )
}

export default Home