import PhoneInput, { isValidPhoneNumber, type Country } from "react-phone-number-input"
import "react-phone-number-input/style.css"
// Bundled flags: the default loads them from a CDN, which shows a broken
// image when that host is slow or blocked (e.g. behind the hotspot).
import flags from "react-phone-number-input/flags"
import { getCountry } from "../utils/currency"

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
