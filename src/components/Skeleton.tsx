export const Skeleton = ({ className = "" }: { className?: string }) => (
    <div className={`animate-pulse bg-pale rounded ${className}`} />
)

export default Skeleton