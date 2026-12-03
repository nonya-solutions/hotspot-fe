export const Skeleton = ({ className = "" }: { className?: string }) => (
    <div className={`animate-pulse bg-pale rounded-lg ${className}`} />
)

export default Skeleton