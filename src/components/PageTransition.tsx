import { ReactNode } from "react"
import { motion } from "framer-motion"
import { useLocation } from "react-router"
import { useUiPrefs } from "../store/ui"
import PageBoundary from "./PageBoundary"
import { pageSkeleton } from "./PageSkeletons"

const EASE = [0.22, 1, 0.36, 1] as const

/**
 * App-like page change: the new page fades in and rises a little. (No blur:
 * blurring a whole page stutters on cheap phones.) Turned off with
 * Settings → Interface → Animations. The menu stays usable while a page
 * downloads.
 */
const PageTransition = ({ children }: { children: ReactNode }) => {
    const { pathname } = useLocation()
    const animations = useUiPrefs(s => s.animations)
    if (!animations) return <PageBoundary key={pathname} fallback={pageSkeleton(pathname)}>{children}</PageBoundary>
    return (
        <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: EASE }}
        >
            <PageBoundary fallback={pageSkeleton(pathname)}>{children}</PageBoundary>
        </motion.div>
    )
}

export default PageTransition
