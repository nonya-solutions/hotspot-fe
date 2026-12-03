import { Route, Routes } from "react-router"
import auth from "./auth"
import NotFound from "../pages/base/NotFound"
import admin from "./admin"
import Layout from "../components/Layout"
import Index from "../pages/Index"
import Landing from "../pages/Landing"
import PaymentCallback from "../pages/payment/callback"
import Super from "./super"
import Terms from "../pages/legal/terms"
import Privacy from "../pages/legal/privacy"


const index = () => {



    return (

        <Layout>
            <Routes>
                <Route path="/" Component={Landing} />
                <Route path="/app" Component={Index} />
                <Route path="/payment/callback" Component={PaymentCallback} />
                <Route path="/terms" Component={Terms} />
                <Route path="/privacy" Component={Privacy} />
                <Route path="/auth/*" Component={auth} />
                <Route path="/admin/*" Component={admin} />
                <Route path="/super/*" Component={Super} />
                <Route path="/*" Component={NotFound} />
            </Routes>
        </Layout>
    )
}

export default index