import { Route, Routes } from "react-router"
import auth from "./auth"
import NotFound from "../pages/base/NotFound"
import admin from "./admin"
import Layout from "../components/Layout"
import Index from "../pages/Index"
import Landing from "../pages/Landing"
import PaymentCallback from "../pages/payment/callback"
import Super from "./super"
import Agent from "./agent"
import Terms from "../pages/legal/terms"
import Privacy from "../pages/legal/privacy"
import PhoneGate from "../components/PhoneGate"
import VisitBar from "../components/VisitBar"
import Remote from "../pages/remote"
import Pay from "../pages/pay"


const index = () => {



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
            <PhoneGate />
            <VisitBar />
        </Layout>
    )
}

export default index