import { ReactNode } from "react"

interface SpinnerProps {
    // Defaults to the surrounding text color, so the spinner always
    // contrasts with the button or surface it sits on.
    color?: string
}

const Spinner = ({ color }: SpinnerProps) => {
    return (
        <svg style={{ color: "inherit" }} fill={color || "currentColor"} className="h-8 w-full " viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M12,4a8,8,0,0,1,7.89,6.7A1.53,1.53,0,0,0,21.38,12h0a1.5,1.5,0,0,0,1.48-1.75,11,11,0,0,0-21.72,0A1.5,1.5,0,0,0,2.62,12h0a1.53,1.53,0,0,0,1.49-1.3A8,8,0,0,1,12,4Z"><animateTransform attributeName="transform" type="rotate" dur="0.5s" values="0 12 12;360 12 12" repeatCount="indefinite" /></path></svg>
    )
}

export interface Props extends Partial<SpinnerProps> {
    children: ReactNode
    loading: boolean
}

const Loader = (p: Props) => {
    return p?.loading ? <Spinner color={p?.color} /> : p?.children
}

export default Loader