import { MagnifyingGlassIcon } from "@phosphor-icons/react"

/** The search box above a list. */
const SearchField = ({ value, onChange, placeholder, className = "w-full sm:w-72" }: {
    value: string
    onChange: (value: string) => void
    placeholder: string
    className?: string
}) => (
    <label className={`bg-field rounded-lg h-10 flex items-center px-3 gap-2 focus-within:ring-2 focus-within:ring-primary/30 ${className}`}>
        <MagnifyingGlassIcon size={16} className="shrink-0 text-text/40" />
        <input
            type="search"
            aria-label={placeholder}
            className="bg-transparent outline-none w-full min-w-0 text-sm"
            placeholder={placeholder}
            value={value}
            onChange={e => onChange(e.target.value)}
        />
    </label>
)

export default SearchField
