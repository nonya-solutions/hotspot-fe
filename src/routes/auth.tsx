import { Route, Routes } from "react-router"
import login from "../pages/auth/login"
import signup from "../pages/auth/signup"
import GoogleCallback from "../pages/auth/oauth"
import ChoosePassword from "../pages/auth/password"
import Forgot from "../pages/auth/forgot"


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