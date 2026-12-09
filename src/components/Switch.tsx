export interface SwitchProps {
    checked: boolean
    onChange: (checked: boolean) => void
    "aria-label"?: string
    disabled?: boolean
}

/**
 * On/off switch. Same proportions everywhere (the phone touch-size rules
 * skip role="switch"); on phones it is a little larger and gets an
 * invisible 44px tap area around it.
 */
const Switch = ({ checked, onChange, disabled, ...rest }: SwitchProps) => {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            disabled={disabled}
            onClick={() => onChange(!checked)}
            {...rest}
            className={`
                relative inline-flex items-center shrink-0 rounded-full
                w-11 h-6 sm:w-9 sm:h-5
                before:absolute before:-inset-x-1 before:-inset-y-2.5 before:content-['']
                transition-colors duration-200 ease-in-out
                disabled:opacity-40 disabled:cursor-not-allowed
                ${checked ? "bg-primary" : "bg-text/20"}
            `}
        >
            <span
                className={`
                    inline-block rounded-full bg-white shadow-sm
                    w-5 h-5 sm:w-4 sm:h-4
                    transform transition-transform duration-200 ease-in-out
                    ${checked ? "translate-x-5.5 sm:translate-x-4.5" : "translate-x-0.5"}
                `}
            />
        </button>
    )
}

export default Switch
