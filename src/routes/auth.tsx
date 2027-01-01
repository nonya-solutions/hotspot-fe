import { Route, Routes } from "react-router"
import login from "../pages/auth/login"
import GoogleCallback from "../pages/auth/oauth"
import { lazyPage } from "../utils/lazyPage"

const signup = lazyPage(() => import("../pages/auth/signup"))
const ChoosePassword = lazyPage(() => import("../pages/auth/password"))
const Forgot = lazyPage(() => import("../pages/auth/forgot"))


const auth = () => {
    return (
        <Routes>
            <Route path="/login" Component={login} />
            <Route path="/signup" Component={signup} />
            <Route path="/oauth" Component={GoogleCallback} />
            <Route path="/forgot" Component={Forgot} />
            <Route path="/password" Component={ChoosePassword} />
        </Routes>
    )
}

export default auth