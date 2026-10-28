import { Check } from "@phosphor-icons/react"
import { HTMLAttributes } from "react"

export interface CheckboxProps extends HTMLAttributes<HTMLButtonElement> {
    checked: boolean
    onChange: () => void
    "aria-label"?: string
    indeterminate?: boolean
}

const Checkbox = ({ checked, onChange, indeterminate, className, ...rest }: CheckboxProps) => {
    return (
        <button
            type="button"
            role="checkbox"
            aria-checked={indeterminate ? "mixed" : checked}
            onClick={onChange}
            {...rest}
            className={`
                flex items-center justify-center
                w-4 h-4 rounded
                border transition-colors duration-150
                ${checked || indeterminate
                    ? "bg-primary border-primary"
                    : "bg-transparent border-text/10"
                }
                 
            ${className}`}
        >
            {checked && !indeterminate && (
                <Check size={11} weight="bold" className="text-white" />
            )}
            {indeterminate && (
                <div className="w-2 h-0.5 bg-white rounded-full" />
            )}
        </button>
    )
}
export default Checkbox