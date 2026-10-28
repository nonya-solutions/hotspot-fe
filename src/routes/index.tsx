import { Route, Routes } from "react-router"
import auth from "./auth"
import NotFound from "../pages/base/NotFound"
import admin from "./admin"
import Layout from "../components/Layout"
import Index from "../pages/Index"
import PaymentCallback from "../pages/payment/callback"


const index = () => {



    return (

        <Layout>
            <Routes>
                <Route path="/" Component={Index} />
                <Route path="/payment/callback" Component={PaymentCallback} />
                <Route path="/auth/*" Component={auth} />
                <Route path="/admin/*" Component={admin} />
                <Route path="/*" Component={NotFound} />
            </Routes>
        </Layout>
    )
}

export default index