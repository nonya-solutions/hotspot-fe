import { HTMLAttributes, ReactNode } from "react"
import Empty from "./Empty"


export interface Props<T> extends HTMLAttributes<HTMLDivElement> {
    items: T[]
    render: (item: T, index: number) => ReactNode
    emptyContainer?: ReactNode
    emptyTitle?: string
    emptyCaption?: string
    isLoading?: boolean
    loadingContainer?: ReactNode
}
const List = <T,>({ items, render, emptyContainer, emptyTitle, emptyCaption, className }: Props<T>) => {
    return (
        <div className={`${className}`}>
            {
                items?.length == 0
                    ?
                    emptyContainer ? emptyContainer : <Empty title={emptyTitle} caption={emptyCaption} />
                    :
                    items?.map((render))
            }
        </div>
    )
}

export default List