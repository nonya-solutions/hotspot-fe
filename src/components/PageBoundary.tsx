import { Component, Suspense, type ReactNode } from "react"
import { distrustKept } from "../api/kept"
import { SkeletonLines, SkeletonStats } from "./Skeleton"

/** Shown instead of a blank screen when a page can't be downloaded or breaks. */
class Catch extends Component<{ quiet?: boolean; children: ReactNode }, { failed: boolean }> {
    state = { failed: false }
    static getDerivedStateFromError() { return { failed: true } }
    componentDidCatch() { distrustKept() }
    render() {
        if (!this.state.failed) return this.props.children
        if (this.props.quiet) return null
        return (
            <div role="alert" className="flex min-h-64 flex-col items-center justify-center gap-4 p-6 text-center">
                <div>
                    <p className="font-semibold">This page didn't load</p>
                    <p className="text-sm text-text/60">Check your connection, then try again.</p>
                </div>
                <button type="button" onClick={() => window.location.reload()} className="h-11 rounded-lg bg-primary px-5 text-paper">
                    Try again
                </button>
            </div>
        )
    }
}

const PageSkeleton = () => (
    <div className="flex flex-col gap-6">
        <SkeletonStats />
        <SkeletonLines lines={5} />
    </div>
)

/**
 * Wraps anything made with lazyPage: a placeholder while it downloads, and a
 * retry if it can't. quiet shows nothing in either case, for extras that the
 * page works without.
 */
const PageBoundary = ({ children, quiet, fallback }: { children: ReactNode; quiet?: boolean; fallback?: ReactNode }) => (
    <Catch quiet={quiet}>
        <Suspense fallback={quiet ? null : fallback ?? <PageSkeleton />}>{children}</Suspense>
    </Catch>
)

export default PageBoundary
