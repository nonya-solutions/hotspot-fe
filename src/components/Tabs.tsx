import { ReactNode } from "react"

export interface TabI {
    badge: ReactNode
    value: string
}

export interface Props {
    value: TabI
    setValue: (v: TabI) => void
    tabs: TabI[]
}

// @ts-expect-error
const Tab = (t: TabI) => {
    return (
        <div>{t?.value}</div>
    )
}

// @ts-expect-error
const Tabs = (p: Props) => {
    return (
        <div>Tabs</div>
    )
}

export default Tabs