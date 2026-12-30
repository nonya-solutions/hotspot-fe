import PhoneInput, { getCountryCallingCode, isValidPhoneNumber, type Country } from "react-phone-number-input"
import "react-phone-number-input/style.css"
// Bundled flags: the default loads them from a CDN, which shows a broken
// image when that host is slow or blocked (e.g. behind the hotspot).
import flags from "react-phone-number-input/flags"
import { Listbox, ListboxButton, ListboxOption, ListboxOptions } from "@headlessui/react"
import { CaretDownIcon, CheckIcon } from "@phosphor-icons/react"
import type { ComponentType } from "react"
import { getCountry } from "../utils/currency"
import { toE164 } from "../api/payment"

/* The library's own country picker is a native <select>; this is the
   app's themed list instead (same Headless UI Listbox as Dropdown:
   keyboard, type-ahead, portalled so a modal never clips it). */
interface CountryOption {
    value?: Country
    label: string
    divider?: boolean
}

const CountrySelect = ({ value, onChange, options, iconComponent: Icon, disabled, readOnly }: {
    value?: Country
    onChange: (v?: Country) => void
    options: CountryOption[]
    iconComponent: ComponentType<{ country?: Country; label: string }>
    disabled?: boolean
    readOnly?: boolean
}) => {
    const list = options.filter(o => !o.divider)
    const current = list.find(o => o.value === value)
    return (
        <Listbox value={value ?? ""} onChange={(v: string) => onChange((v || undefined) as Country | undefined)} disabled={disabled || readOnly}>
            <ListboxButton
                aria-label="Country"
                className="mr-2 flex h-9 shrink-0 items-center gap-1.5 rounded-md pr-1 outline-none data-[focus]:ring-2 data-[focus]:ring-primary/30 disabled:opacity-60"
            >
                {({ open }) => (
                    <>
                        <span className="flex h-[1em] items-center text-base [&_svg]:h-[1em] [&_img]:h-[1em] [&_svg]:w-auto [&_img]:w-auto">
                            <Icon country={value} label={current?.label ?? "International"} />
                        </span>
                        {list.length > 1 && <CaretDownIcon size={11} weight="fill" className={`opacity-50 transition-transform ${open ? "rotate-180" : ""}`} />}
                    </>
                )}
            </ListboxButton>
            {list.length > 1 && (
                <ListboxOptions
                    anchor={{ to: "bottom start", gap: 6 }}
                    transition
                    className="z-[100] w-72 max-h-72 overflow-auto rounded-lg bg-overlay py-1 shadow-xl outline-none transition duration-100 ease-out data-[closed]:scale-95 data-[closed]:opacity-0"
                >
                    {list.map(o => (
                        <ListboxOption
                            key={o.value ?? "intl"}
                            value={o.value ?? ""}
                            className="group flex cursor-pointer items-center gap-3 px-4 py-2 text-sm text-text/75 select-none data-[focus]:bg-text/5 data-[selected]:font-medium data-[selected]:text-primary"
                        >
                            <span className="flex h-[1em] w-6 shrink-0 items-center [&_svg]:h-[1em] [&_img]:h-[1em] [&_svg]:w-auto [&_img]:w-auto">
                                <Icon country={o.value} label={o.label} />
                            </span>
                            <span className="min-w-0 flex-1 truncate">{o.label}</span>
                            <CheckIcon size={14} weight="bold" className="invisible shrink-0 group-data-[selected]:visible" />
                        </ListboxOption>
                    ))}
                </ListboxOptions>
            )}
        </Listbox>
    )
}

/**
 * Phone number input (react-phone-number-input / libphonenumber):
 * country picker with flags, as-you-type formatting, and validation.
 * The value is always E.164 (e.g. +256775000222) or "" when empty, which
 * is what the API stores. Themed through .PhoneInput* rules in index.css.
 */
interface PhoneFieldProps {
    label?: string
    value: string
    onChange: (e164: string) => void
    placeholder?: string
    hint?: string
    defaultCountry?: Country
    /** Restrict the country picker, e.g. ["UG"] for Mobile Money. */
    countries?: Country[]
    /** Show an error under the field once the user has typed something invalid. */
    validate?: boolean
    disabled?: boolean
    className?: string
    /** "auth" matches the sign-in screens' fields (rounded, bordered). */
    look?: "default" | "auth"
}

export const isValidPhone = (v: string) => Boolean(v) && isValidPhoneNumber(v)

/** The number saved on a profile, ready to prefill a field that takes
 *  `country` numbers; "" when it is missing, wrong or from elsewhere. */
export const profilePhone = (saved: string | undefined, country: Country) => {
    if (!saved) return ""
    const dial = getCountryCallingCode(country)
    const phone = toE164(saved, dial)
    return phone.startsWith(`+${dial}`) && isValidPhone(phone) ? phone : ""
}

export default function PhoneField({
    label,
    value,
    onChange,
    placeholder = "0775 000 222",
    hint,
    defaultCountry = getCountry() as Country,
    countries,
    validate = true,
    disabled,
    className = "",
    look = "default",
}: PhoneFieldProps) {
    const invalid = validate && Boolean(value) && !isValidPhoneNumber(value)

    return (
        <div className={`w-full ${className}`}>
            {label && (
                <label className={look === "auth" ? "mb-1.5 block text-sm font-medium text-text/75" : "text-sm text-text/60 mb-1 block"}>{label}</label>
            )}
            <div
                className={
                    look === "auth"
                        ? `flex h-12 w-full items-center rounded-lg bg-field px-4 transition-colors ${invalid ? "ring-2 ring-danger/40" : "focus-within:ring-2 focus-within:ring-primary/40"}`
                        : `bg-field rounded-lg h-12 flex items-center w-full px-4 focus-within:ring-2 ${invalid ? "ring-2 ring-danger/40 focus-within:ring-danger/40" : "focus-within:ring-primary/30"}`
                }
            >
                <PhoneInput
                    flags={flags}
                    countrySelectComponent={CountrySelect}
                    // Show local format (0775 000222); other countries are
                    // picked from the flag menu.
                    international={false}
                    defaultCountry={defaultCountry}
                    countries={countries}
                    addInternationalOption={!countries}
                    value={value || undefined}
                    onChange={v => onChange(v ?? "")}
                    placeholder={placeholder}
                    disabled={disabled}
                />
            </div>
            {invalid ? (
                <p className="text-xs text-danger mt-1">Enter a valid phone number</p>
            ) : (
                hint && <p className="text-xs text-text/40 mt-1">{hint}</p>
            )}
        </div>
    )
}
