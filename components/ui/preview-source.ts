import type { Art } from "@/lib/shop"
import worker from "pdfjs-dist/build/pdf.worker.min.mjs?url"

export type PreviewSource = {
  pages: number
  render: (page: number, signal: AbortSignal) => Promise<HTMLCanvasElement>
}

function canvas(width: number, height: number) {
  const cv = document.createElement("canvas")
  cv.width = Math.max(1, Math.round(width))
  cv.height = Math.max(1, Math.round(height))
  return cv
}

// Keep private artwork in memory for the lifetime of this preview only.
export async function openArtwork(
  file: Pick<Art, "id" | "mime">,
  signal: AbortSignal,
): Promise<PreviewSource> {
  const small = matchMedia("(max-width: 720px)").matches
  const response = fetch("/api/files/" + file.id, { signal }).then((res) => {
    if (!res.ok) throw Error("Макет недоступен")
    return res
  })
  if (file.mime !== "application/pdf") {
    const blob = await response.then((res) => res.blob())
    signal.throwIfAborted()
    const bitmap = await createImageBitmap(blob)
    try {
      signal.throwIfAborted()
      const scale = Math.min(1, (small ? 1280 : 1800) / Math.max(bitmap.width, bitmap.height))
      const cv = canvas(bitmap.width * scale, bitmap.height * scale)
      cv.getContext("2d")!.drawImage(bitmap, 0, 0, cv.width, cv.height)
      return { pages: 1, render: async () => cv }
    } finally {
      bitmap.close()
    }
  }

  const [pdf, data] = await Promise.all([import("pdfjs-dist"), response.then((res) => res.arrayBuffer())])
  signal.throwIfAborted()
  pdf.GlobalWorkerOptions.workerSrc = worker
  const task = pdf.getDocument({ data, maxImageSize: 48000000, useSystemFonts: true })
  const dispose = () => {
    signal.removeEventListener("abort", dispose)
    void task.destroy().catch(() => {})
  }
  signal.addEventListener("abort", dispose, { once: true })
  const doc = await task.promise
  const pages = doc.numPages
  return {
    pages,
    async render(page, pageSignal) {
      const sheet = await doc.getPage(page)
      pageSignal.throwIfAborted()
      const { width, height } = sheet.getViewport({ scale: 1 })
      const viewport = sheet.getViewport({ scale: (small ? 1280 : 1600) / Math.max(width, height) })
      const cv = canvas(viewport.width, viewport.height)
      const drawing = sheet.render({ viewport, canvas: cv, canvasContext: cv.getContext("2d")! })
      const cancel = () => drawing.cancel()
      pageSignal.addEventListener("abort", cancel, { once: true })
      try {
        await drawing.promise
        return cv
      } finally {
        pageSignal.removeEventListener("abort", cancel)
        sheet.cleanup()
        if (pages === 1 && !signal.aborted) dispose()
      }
    },
  }
}
