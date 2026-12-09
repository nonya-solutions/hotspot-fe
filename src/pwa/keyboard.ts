/**
 * Phones: submitting closes the on-screen keyboard, so the result (toast,
 * next screen, error under the field) isn't hidden behind it.
 *
 * - a form is submitted (Go / Enter, or its submit button), or
 * - Enter is pressed in a single-line field that isn't in a form, or
 * - a submit-looking button is tapped while a field has the keyboard up.
 */

const touch = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches

const typing = (el: Element | null): el is HTMLElement =>
    !!el && (el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && !["checkbox", "radio", "range", "button", "submit"].includes((el as HTMLInputElement).type)) || (el as HTMLElement).isContentEditable)

const dismiss = () => {
    const el = document.activeElement
    if (typing(el)) el.blur()
}

if (touch) {
    document.addEventListener("submit", () => dismiss(), true)

    document.addEventListener("keydown", e => {
        if (e.key !== "Enter" || e.isComposing) return
        const el = e.target as HTMLElement
        if (el.tagName !== "INPUT" || el.closest("form")) return
        // After the page's own Enter handler has run.
        setTimeout(() => { if (document.activeElement === el) el.blur() }, 0)
    }, true)

    document.addEventListener("click", e => {
        const btn = (e.target as HTMLElement).closest?.("button")
        if (!btn || btn.dataset.keepKeyboard !== undefined) return
        // Buttons that live inside a field (show password, camera, clear)
        // keep the keyboard; actions elsewhere put it away.
        if (btn.closest("[data-field]")) return
        if (btn.type === "submit" || btn.closest("[data-actions]") || /\b(save|send|apply|submit|continue|confirm|sign in|log in|create|add|pay|search|done)\b/i.test(btn.textContent ?? "")) {
            dismiss()
        }
    }, true)
}

export {}
