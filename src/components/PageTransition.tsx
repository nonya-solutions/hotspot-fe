import { ReactNode } from "react"
import { motion } from "framer-motion"
import { useLocation } from "react-router"
import { useUiPrefs } from "../store/ui"

const EASE = [0.22, 1, 0.36, 1] as const

/**
 * App-like page change: the new page rises a little and comes out of a
 * soft blur. Turned off with Settings → Interface → Animations.
 */
const PageTransition = ({ children }: { children: ReactNode }) => {
    const { pathname } = useLocation()
    const animations = useUiPrefs(s => s.animations)
    if (!animations) return <>{children}</>
    return (
        <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 0.45, ease: EASE }}
        >
            {children}
        </motion.div>
    )
}

export default PageTransition
