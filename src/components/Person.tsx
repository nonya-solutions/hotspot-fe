import type { ReactNode } from "react"
import Avatar from "./Avatar"
import { photoUrl } from "../utils/photo"

/** Someone in a list: their photo (or initials), name and a smaller line. */
const Person = ({ name, photo, sub }: { name: string; photo?: string; sub?: ReactNode }) => (
    <div className="flex items-center gap-3 min-w-0">
        <Avatar name={name} src={photoUrl(photo)} />
        <div className="min-w-0">
            <p className="font-medium truncate">{name || "—"}</p>
            {sub && <p className="text-xs text-text/50 truncate">{sub}</p>}
        </div>
    </div>
)

export default Person
