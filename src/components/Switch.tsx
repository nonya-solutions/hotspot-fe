export interface SwitchProps {
    checked: boolean
    onChange: (checked: boolean) => void
    "aria-label"?: string
    disabled?: boolean
}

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
                relative inline-flex items-center
                w-9 h-5 rounded-full shrink-0
                transition-colors duration-200 ease-in-out
                disabled:opacity-40 disabled:cursor-not-allowed
                ${checked ? "bg-primary" : "bg-text/20"}
            `}
        >
            <span
                className={`
                    inline-block w-4 h-4 rounded-full bg-white shadow-sm
                    transform transition-transform duration-200 ease-in-out
                    ${checked ? "translate-x-4.5" : "translate-x-1"}
                `}
            />
        </button>
    )
}

export default Switch