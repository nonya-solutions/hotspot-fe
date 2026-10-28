import { useState } from "react"
import { Link, useNavigate } from "react-router"
import GoogleIcon from "../../assets/google.svg"
import { Post } from "../../api/index"
import { redirectToGoogleAuth } from "../../hooks/oauth"
import Loader from "../../components/Loader"
import { useAuthStore } from "../../store/auth"
import { User } from "../admin/users"
import Logo from "../../components/Logo"
// import { useAuthStore } from "@/store/auth"

interface LoginRequest {
    email: string
    password: string
}

interface LoginResponse {
    token: string
    user: User
}

const Login = () => {
    const navigate = useNavigate()

    const [email, setEmail] = useState("")
    const [password, setPassword] = useState("")
    const [loading, setLoading] = useState(false)
    const { setAuth } = useAuthStore()
    const [error, setError] = useState("")

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setError("")

        if (!email || !password) {
            setError("Please enter your email and password.")
            return
        }

        setLoading(true)
        try {
            const res = await Post<LoginResponse, LoginRequest>("auth/login", {
                email,
                password,
            })

            if (res.status >= 400) {
                setError(res.msg || "Invalid email or password")
                return
            }

            setAuth(res.data.token, res.data.user)
            navigate("/")
        } catch {
            setError("Something went wrong. Please try again.")
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="flex items-center justify-center min-h-screen px-4 py-8">

            <form onSubmit={handleSubmit} className="w-full max-w-md mx-auto flex flex-col items-center justify-center gap-4 bg-pale p-6 sm:p-10 rounded-lg">

                <div className="flex flex-col gap-1 items-center ">
                    {/* <h3 className="text-xl font-semibold"><span className="text-primary">Hotspot</span> manager</h3> */}
                    <Logo />
                    <p className="text-text/50">Login to continues</p>
                </div>

                {error && (
                    <p className="text-danger text-sm w-full text-center">{error}</p>
                )}

                {/* email  */}
                <div className="w-full flex flex-col gap-1">
                    <p>Email</p>
                    <input
                        autoComplete="off"
                        type="text"
                        placeholder="isaac@gmail.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="outline-0 p-4 h-10 rounded-lg bg-transparent border border-text/10 w-full"
                    />
                </div>

                {/* password  */}
                <div className="w-full flex flex-col gap-1">
                    <p>Password</p>
                    <input
                        type="password"
                        autoComplete="off"
                        autoFocus={false}
                        placeholder="********"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="outline-0 h-10 p-4 rounded-lg bg-transparent border border-text/10 w-full"
                    />
                </div>

                <Link to={"/"}>Forgot your password?</Link>

                <button type="submit" disabled={loading} className="btn h-10 rounded-lg text-paper font-medium bg-text w-full disabled:opacity-50">
                    <Loader loading={loading} >
                        login
                    </Loader>
                </button>

                <p>Don't have an account, <Link className="underline" to={"/auth/signup"}>signup?</Link></p>

                <div className="flex w-full items-center gap-2">
                    <div className="border-b border-text/10 flex-1" />
                    <p className="text-text/40">or</p>
                    <div className="border-b border-text/10 flex-1" />
                </div>

                {/* google auth trigger — plain redirect, no SDK/FedCM involved */}
                <button
                    type="button"
                    onClick={redirectToGoogleAuth}
                    className="btn h-11 flex p-4 items-center justify-between rounded-lg  font-medium bg-paper w-full"
                >
                    <img src={GoogleIcon} className="h-5 w-5" alt="" />
                    <p>continue with google</p>
                    <div></div>
                </button>

            </form>

        </div>
    )
}

export default Login