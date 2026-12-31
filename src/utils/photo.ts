import { API_BASE_URL } from "../api/base"

/** The most a profile photo may weigh (the API refuses more). */
export const MAX_PHOTO_BYTES = 2 * 1024

/** Address of a saved photo, from the key on the user. */
export const photoUrl = (key?: string) => (key ? `${API_BASE_URL}/public/${key}` : undefined)

const load = (file: File) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
        const url = URL.createObjectURL(file)
        const img = new Image()
        img.onload = () => { URL.revokeObjectURL(url); resolve(img) }
        img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("This picture can't be opened. Try a JPG or PNG.")) }
        img.src = url
    })

const encode = (canvas: HTMLCanvasElement, type: string, quality: number) =>
    new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, quality))

const toBase64 = (blob: Blob) =>
    new Promise<string>((resolve, reject) => {
        const r = new FileReader()
        r.onload = () => resolve(String(r.result).split(",")[1] ?? "")
        r.onerror = () => reject(new Error("This picture can't be read."))
        r.readAsDataURL(blob)
    })

/**
 * Crops any picture to a centred square and shrinks it until it fits in
 * MAX_PHOTO_BYTES: the largest size that still looks acceptable wins.
 * Returns it as base64.
 */
export const shrinkPhoto = async (file: File): Promise<string> => {
    const img = await load(file)
    const side = Math.min(img.naturalWidth, img.naturalHeight)
    if (!side) throw new Error("This picture can't be opened. Try a JPG or PNG.")
    const canvas = document.createElement("canvas")
    const ctx = canvas.getContext("2d")
    if (!ctx) throw new Error("This browser can't resize pictures.")

    for (const size of [128, 112, 96, 80, 64, 48, 32]) {
        canvas.width = canvas.height = size
        ctx.imageSmoothingQuality = "high"
        ctx.fillStyle = "#fff"
        ctx.fillRect(0, 0, size, size)
        ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, size, size)
        for (const quality of [0.8, 0.65, 0.5]) {
            // Browsers that can't write WebP return a PNG instead: use JPEG.
            let blob = await encode(canvas, "image/webp", quality)
            if (blob?.type !== "image/webp") blob = await encode(canvas, "image/jpeg", quality)
            if (blob && blob.size <= MAX_PHOTO_BYTES) return toBase64(blob)
        }
    }
    throw new Error("This picture couldn't be made small enough. Try another one.")
}
