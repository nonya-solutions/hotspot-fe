import { Listbox, ListboxButton, ListboxOption, ListboxOptions } from "@headlessui/react"
import type { ReactNode } from "react"
import { CaretDownIcon, CheckIcon } from "@phosphor-icons/react"

/**
 * Themed select built on Headless UI's Listbox: keyboard navigation,
 * type-ahead, ARIA roles and focus management come from the library;
 * the look comes from our theme tokens. The option list is anchored and
 * portalled, so it is never clipped by a modal or a scrolling table.
 */

export type DropdownOption<T extends string> = T | { value: T; label: string; icon?: ReactNode }

interface DropdownProps<T extends string> {
    label?: string
    value: T
    onChange: (value: T) => void
    options: readonly DropdownOption<T>[]
    placeholder?: string
    /**
     * field   - full-width form field (default)
     * inline  - sits inside another field, e.g. a unit picker next to a number
     * compact - small toolbar/filter control
     */
    variant?: "field" | "inline" | "compact"
    className?: string
    disabled?: boolean
}

const optValue = <T extends string>(o: DropdownOption<T>): T => (typeof o === "string" ? o : o.value)
const optLabel = <T extends string>(o: DropdownOption<T>): string => (typeof o === "string" ? o : o.label)
const optIcon = <T extends string>(o?: DropdownOption<T>): ReactNode => (o && typeof o !== "string" ? o.icon : null)

const buttonClass = {
    field: "bg-field rounded-lg h-12 px-4 w-full flex items-center justify-between gap-3 text-left text-[inherit] data-[focus]:ring-2 data-[focus]:ring-primary/30 data-[open]:ring-2 data-[open]:ring-primary/30",
    inline: "h-full px-3 flex items-center gap-1.5 text-text/70 data-[focus]:text-primary",
    compact: "h-9 px-3 rounded-lg bg-field flex items-center justify-between gap-2 text-xs text-text/70 data-[focus]:ring-2 data-[focus]:ring-primary/30",
}

export default function Dropdown<T extends string>({
    label,
    value,
    onChange,
    options,
    placeholder = "Select option",
    variant = "field",
    className = "",
    disabled,
}: DropdownProps<T>) {
    const selected = options.find(o => optValue(o) === value)
    const display = selected ? optLabel(selected) : value || placeholder

    const control = (
        <Listbox value={value} onChange={onChange} disabled={disabled}>
            <ListboxButton className={`${buttonClass[variant]} outline-none disabled:opacity-50 ${variant === "field" ? "" : className}`}>
                {({ open }) => (
                    <>
                        <span className={`flex items-center gap-2.5 min-w-0 ${!selected && !value ? "text-text/40" : ""}`}>
                            {optIcon(selected)}
                            <span className="truncate">{display}</span>
                        </span>
                        <CaretDownIcon
                            weight="fill"
                            size={variant === "field" ? 14 : 11}
                            className={`shrink-0 opacity-60 transition-transform ${open ? "rotate-180" : ""}`}
                        />
                    </>
                )}
            </ListboxButton>
            <ListboxOptions
                anchor={{ to: "bottom start", gap: 4 }}
                transition
                className="z-[100] min-w-[var(--button-width)] max-h-64 overflow-auto rounded-lg bg-overlay py-1 shadow-xl outline-none transition duration-100 ease-out data-[closed]:scale-95 data-[closed]:opacity-0"
            >
                {options.length === 0 && <div className="px-4 py-2 text-sm text-text/40">No options</div>}
                {options.map(o => (
                    <ListboxOption
                        key={optValue(o)}
                        value={optValue(o)}
                        className="group flex cursor-pointer items-center justify-between gap-4 px-4 py-2 text-sm text-text/75 select-none data-[focus]:bg-text/5 data-[selected]:font-medium data-[selected]:text-primary"
                    >
                        <span className="flex items-center gap-2.5 min-w-0">
                            {optIcon(o)}
                            <span className="truncate">{optLabel(o)}</span>
                        </span>
                        <CheckIcon size={14} weight="bold" className="invisible shrink-0 group-data-[selected]:visible" />
                    </ListboxOption>
                ))}
            </ListboxOptions>
        </Listbox>
    )

    if (variant !== "field") return control

    return (
        <div className={`w-full min-w-0 ${className}`}>
            {label && <label className="text-sm text-text/60 mb-1 block">{label}</label>}
            <div className="relative w-full">{control}</div>
        </div>
    )
}
