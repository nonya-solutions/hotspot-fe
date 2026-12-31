/**
 * For secrets that must be typed each time. Browsers fill saved passwords into
 * any type="password" field, whatever autocomplete says, so these are text
 * fields masked with `masked` instead. The data attributes are for 1Password,
 * LastPass, Bitwarden and Dashlane.
 */
export const noFill = {
    type: "text",
    autoComplete: "off",
    autoCorrect: "off",
    autoCapitalize: "none",
    spellCheck: false,
    "data-1p-ignore": "true",
    "data-lpignore": "true",
    "data-bwignore": "true",
    "data-form-type": "other",
} as const

export const masked = "[-webkit-text-security:disc] placeholder:[-webkit-text-security:none]"
