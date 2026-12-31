import { useAuthStore, endVisit, useVisiting } from "../store/auth"

/** Always on screen while a super admin is in someone else's console. */
const VisitBar = () => {
    const visiting = useVisiting()
    const user = useAuthStore(s => s.user)
    if (!visiting) return null
    return (
        <div role="status" className="fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 flex justify-center px-4 pointer-events-none">
            <div className="pointer-events-auto flex items-center gap-3 max-w-full rounded-full bg-orange-500 py-1.5 pl-5 pr-1.5 text-sm text-white shadow-lg">
                <span className="truncate">You're in <strong>{user?.name || user?.email}</strong>'s console</span>
                <button type="button" onClick={endVisit} className="h-9 px-4 shrink-0 rounded-full bg-white font-medium text-[#111318]">Exit</button>
            </div>
        </div>
    )
}

export default VisitBar
