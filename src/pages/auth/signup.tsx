import { useState } from "react"
import { Link, useNavigate } from "react-router"
import { Post } from "../../api/index"
import { useAuthStore } from "../../store/auth"
import { User } from "../admin/users"
import Loader from "../../components/Loader"
import Logo from "../../components/Logo"
// import { useAuthStore } from "@/store/auth"

interface SignupRequest {
    name: string
    email: string
    password: string
}

interface SignupResponse {
    token: string
    user: User
}

const Signup = () => {
    const navigate = useNavigate()

    const [name, setName] = useState("")
    const [email, setEmail] = useState("")
    const [password, setPassword] = useState("")
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState("")
    const { setAuth } = useAuthStore()

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setError("")

        if (!name || !email || !password) {
            setError("Please fill in your name, email and password.")
            return
        }

        setLoading(true)
        try {
            const res = await Post<SignupResponse, SignupRequest>("auth/signup", {
                name,
                email,
                password,
            })

            if (res.status >= 400) {
                setError(res.msg || "Failed to create account")
                return
            }

            setAuth(res?.data?.token, res?.data?.user as User)
            navigate("/")
        } catch {
            setError("Something went wrong. Please try again.")
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="min-h-screen w-full flex flex-col md:flex-row ">

            <div
                style={{ backgroundPosition: "center", backgroundSize: "cover" }}
                className="hidden md:flex flex-1 relative bg-[url(https://images.pexels.com/photos/37605911/pexels-photo-37605911.jpeg)] bg-center bg-bg-cover flex gap-2 items-center justify-center flex-col w-full ">
                <div className="absolute left-0 top-0 text-white bg-black/50 h-full w-full flex flex-col justify-end p-10">
                    <p className="tracking-widest uppercase">Welcome to the future of connectivity.</p>
                    <p className="text-text/50 text-sm">all rights reserved &copy; 2026</p>
                </div>
            </div>

            <form onSubmit={handleSubmit} className="flex-1 flex-col flex w-full gap-6 items-center justify-center bg-pale px-6 py-10">

                <div className="flex flex-col gap-1 items-center ">
                    {/* <h3 className="text-xl font-semibold"><span className="text-primary">Hotspot</span> manager</h3> */}
                    <Logo />
                    <p className="text-text/50">Create a new account</p>
                </div>

                <div className="max-w-md w-full flex flex-col gap-3">

                    {error && (
                        <p className="text-danger text-sm w-full text-center">{error}</p>
                    )}

                    {/* email  */}
                    <div className="w-full flex flex-col gap-1">
                        <p>Email</p>
                        <input
                            type="text"
                            placeholder="isaac@gmail.com"
                            value={email}

                            onChange={(e) => setEmail(e.target.value)}
                            className="outline-0 p-4 h-10 rounded-lg bg-transparent border border-text/10 w-full"
                        />
                    </div>

                    {/* name  */}
                    <div className="w-full flex flex-col gap-1">
                        <p>Name</p>
                        <input
                            type="text"
                            placeholder="tech guy"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className="outline-0 p-4 h-10 rounded-lg bg-transparent border border-text/10 w-full"
                        />
                    </div>

                    {/* password  */}
                    <div className="w-full flex flex-col gap-1">
                        <p>Password</p>
                        <input
                            type="password"
                            placeholder="********"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="outline-0 h-10 p-4 rounded-lg bg-transparent border border-text/10 w-full"
                        />
                    </div>

                    <button type="submit" disabled={loading} className="btn h-10 rounded-lg text-paper font-medium bg-text w-full disabled:opacity-50">
                        <Loader loading={loading}>
                            create account
                        </Loader>
                    </button>

                    <p className="text-center leading-6">By creating your account, you agree to our <br /> <Link to={""} className="underline">Terms of Service</Link> and <Link to={""} className="underline">Privacy Policy.</Link></p>
                </div>

                <Link to="/auth/login" className="h-10 flex items-center justify-center rounded-lg max-w-[50%] font-medium bg-paper w-full">
                    already have an account
                </Link>

            </form>
        </div>
    )
}

export default Signup