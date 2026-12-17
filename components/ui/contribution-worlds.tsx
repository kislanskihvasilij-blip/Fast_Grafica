"use client"
import { useCallback, useEffect, useRef, useState } from "react"
import type { Art, Spec } from "@/lib/shop"
import { openArtwork, type PreviewSource } from "./preview-source"

function FlatPreview({ source }: { source: HTMLCanvasElement }) {
  const img = useRef<HTMLImageElement>(null)
  useEffect(() => {
    let url = ""
    let active = true
    source.toBlob((blob) => {
      if (!active || !img.current || !blob) return
      url = URL.createObjectURL(blob)
      img.current.src = url
    })
    return () => {
      active = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [source])
  return <img ref={img} alt="Предпросмотр макета" style={{ cursor: "default" }} />
}

export function ContributionWorlds({ file, spec }: { file: Art; spec: Spec }) {
  const ref = useRef<HTMLDivElement>(null)
  const [viewer, setViewer] = useState<typeof import("./preview-3d") | null>()
  const fallback = useCallback(() => setViewer(null), [])
  const [source, setSource] = useState<PreviewSource>()
  const [page, setPage] = useState(1)
  const [model, setModel] = useState<{ page: number; cv: HTMLCanvasElement }>()
  const [failed, setFailed] = useState(false)
  const { id, mime } = file

  // On narrow screens the preview sits below the options form in a scrolling dialog.
  useEffect(() => {
    const target = ref.current!
    let active = true
    function load() {
      if (!window.WebGL2RenderingContext) return fallback()
      void import("./preview-3d").then(
        (module) => {
          if (active) setViewer(module)
        },
        () => {
          if (active) fallback()
        },
      )
    }
    const observer =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(
            ([entry]) => {
              if (!entry.isIntersecting) return
              observer?.disconnect()
              load()
            },
            { root: target.closest("[role=dialog]"), rootMargin: "200px" },
          )
    if (observer) observer.observe(target)
    else load()
    return () => {
      active = false
      observer?.disconnect()
    }
  }, [fallback])

  useEffect(() => {
    if (failed) return
    const controller = new AbortController()
    openArtwork({ id, mime }, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setSource(result)
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          controller.abort()
          setFailed(true)
        }
      })
    return () => controller.abort()
  }, [id, mime, failed])

  useEffect(() => {
    if (!source) return
    const controller = new AbortController()
    source
      .render(page, controller.signal)
      .then((cv) => {
        if (!controller.signal.aborted) setModel({ cv, page })
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true)
      })
    return () => controller.abort()
  }, [source, page])

  if (failed)
    return (
      <p className="note">Макет сохранён. Предпросмотр недоступен. Проверьте исходный файл перед заказом.</p>
    )

  const validSize = spec.w > 0 && spec.w <= 10000 && spec.h > 0 && spec.h <= 10000
  const pending = page !== model?.page
  return (
    <div className="preview" ref={ref} aria-busy={pending || viewer === undefined}>
      {!model || !validSize || viewer === undefined ? (
        <div
          className="loading"
          role="status"
          style={{ minHeight: "calc(clamp(170px, 26vh, 288px) + 48px)" }}
        >
          {validSize ? "Готовим макет…" : "Укажите размеры"}
        </div>
      ) : viewer ? (
        <viewer.Model source={model.cv} spec={spec} fallback={fallback} />
      ) : (
        <FlatPreview source={model.cv} />
      )}
      {source && source.pages > 1 && (
        <div className="tools">
          <button disabled={pending || page <= 1} onClick={() => setPage(page - 1)}>
            Назад
          </button>
          <span role="status">{pending ? "Готовим страницу…" : page + " / " + source.pages}</span>
          <button disabled={pending || page >= source.pages} onClick={() => setPage(page + 1)}>
            Далее
          </button>
        </div>
      )}
      {model && validSize && Math.abs(model.cv.width / model.cv.height / (spec.w / spec.h) - 1) > 0.055 && (
        <p className="note">
          Пропорции отличаются. На модели изображение растянуто. В печать передаётся исходный файл.
        </p>
      )}
    </div>
  )
}
