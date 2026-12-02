import { CaretDownIcon } from "@phosphor-icons/react/dist/ssr"
import { useState, useRef, useEffect } from "react"

const labelClass = " text-text/60 mb-1 block "
const fieldWrapClass = "bg-pale rounded h-12 flex items-center w-full focus-within:ring-2 focus-within:ring-primary/30"

interface DropdownProps<T extends string> {
    label?: string
    value: T
    onChange: (value: T) => void
    options: readonly T[]
    placeholder?: string
}

export default function Dropdown<T extends string>({ label, value, onChange, options, placeholder = "Select option" }: DropdownProps<T>) {
    const [open, setOpen] = useState(false)
    const containerRef = useRef<HTMLDivElement>(null)

    // Close on outside click
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
                setOpen(false)
            }
        }
        document.addEventListener("mousedown", handleClickOutside)
        return () => document.removeEventListener("mousedown", handleClickOutside)
    }, [])

    return (
        <div className="flex-1  w-full flex  gap-2  flex-col" ref={containerRef}>
            {label && <p className={labelClass}>{label}</p>}
            <div className="relative  w-full">
                <button
                    type="button"
                    onClick={() => setOpen(o => !o)}
                    className={fieldWrapClass + " px-4 justify-between w-full"}
                >
                    <span>{value || placeholder}</span>
                    <CaretDownIcon weight="fill" className="ml-3" />
                </button>
                {open && (
                    <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-10 bg-overlay rounded shadow-lg border border-text/10 py-1 overflow-hidden">
                        {options.map(o => (
                            <button
                                key={o}
                                type="button"
                                onClick={() => {
                                    onChange(o)
                                    setOpen(false)
                                }}
                                className={`w-full text-left px-4 py-2  hover:bg-text/5 ${o === value ? "text-primary font-medium" : "text-text/70"}`}
                            >
                                {o}
                            </button>
                        ))}
                    </div>
                )}
            </div>
        </div>
    )
}