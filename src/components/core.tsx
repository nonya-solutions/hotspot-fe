export interface Base {
    ID?: number
    CreatedAt?: string
    UpdatedAt?: string
    DeletedAt?: string
}

export interface Amount {
    value: number
    currency: "UGX" | "KSH"
}

export const formatUGX = (amount: number): string => {
    return `UGX ${Math.round(amount).toLocaleString("en-US")}`;
};