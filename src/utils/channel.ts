/** Plain name for how a voucher was sold, as stored by the API. */
export const channelLabel = (c?: string) => ({
    voucher_gateway: "Printed voucher",
    printed: "Printed voucher",
    "mobile-money": "Mobile Money",
    mobile_money: "Mobile Money",
    online: "Mobile Money",
    agent: "Agent",
    manual: "Manual",
} as Record<string, string>)[c ?? ""] ?? (c ? c.charAt(0).toUpperCase() + c.slice(1).replace(/[-_]/g, " ") : "Free")
