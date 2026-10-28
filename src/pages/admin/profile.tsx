import Avatar from "../../components/Avatar"
import { useAuthStore } from "../../store/auth"


const profile = () => {

    const { user } = useAuthStore()

    return (
        <div className="">
            <Avatar variant="lg" />
            <p className="mt-3 border-t border-text/10 pt-3 text-xl font-semibold">{user?.name}</p>
            <p className="text-sm mt-1">{user?.email}</p>
        </div>
    )
}

export default profile