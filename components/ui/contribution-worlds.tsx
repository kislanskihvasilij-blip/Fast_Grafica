"use client"
// Adapted from the supplied ContributionWorlds. Each board is a physical print
// product. Use the actual submitted artwork instead of the calendar's GLB tiles.
import { useEffect, useRef, useState } from "react"
import { useReducedMotion } from "motion/react"
import * as THREE from "three"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js"
import { Minus, Plus, RotateCcw, Move3d } from "lucide-react"
import type { Art, Spec } from "@/lib/shop"
import worker from "pdfjs-dist/build/pdf.worker.min.mjs?url"

async function raster(file: Art, page: number, signal: AbortSignal) {
  const response = await fetch("/api/files/" + file.id, { signal })
  if (!response.ok) throw Error()
  const cv = document.createElement("canvas")
  const ctx = cv.getContext("2d")!
  if (file.mime === "application/pdf") {
    const pdf = await import("pdfjs-dist")
    pdf.GlobalWorkerOptions.workerSrc = worker
    const task = pdf.getDocument({
      data: await response.arrayBuffer(),
      maxImageSize: 48000000,
      useSystemFonts: true,
    })
    try {
      const doc = await task.promise
      const sheet = await doc.getPage(page)
      const { width, height } = sheet.getViewport({ scale: 1 })
      const viewport = sheet.getViewport({ scale: 1600 / Math.max(width, height) })
      cv.width = Math.round(viewport.width)
      cv.height = Math.round(viewport.height)
      await sheet.render({ viewport, canvas: cv, canvasContext: ctx }).promise
      return { cv, pages: doc.numPages }
    } finally {
      await task.destroy()
    }
  }
  const bitmap = await createImageBitmap(await response.blob())
  const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height))
  cv.width = Math.max(1, Math.round(bitmap.width * scale))
  cv.height = Math.max(1, Math.round(bitmap.height * scale))
  ctx.drawImage(bitmap, 0, 0, cv.width, cv.height)
  bitmap.close()
  return { cv, pages: 1 }
}
type Control = { reset: () => void; zoom: (scale: number) => void; turn: (x: number, y: number) => void }
function build(spec: Spec, source: HTMLCanvasElement) {
  const board = new THREE.Group(),
    id = spec.product
  const w = (spec.w / Math.max(spec.w, spec.h)) * 3,
    h = (spec.h / Math.max(spec.w, spec.h)) * 3
  const depth = id === "canvas" ? 0.15 : id === "cards" || id === "flyer" ? 0.1 : 0.016
  const base = new THREE.MeshStandardMaterial({ color: 0xfffdf5, roughness: 0.7 })
  const tex = new THREE.CanvasTexture(source)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  const ink = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: spec.options.includes("laminate") ? 0.25 : 0.84,
    side: THREE.DoubleSide,
    transparent: true,
  })
  const parts = id === "booklet" ? 3 : 1
  for (let i = 0; i < parts; i++) {
    const section = new THREE.Group()
    const a = (i - 1) * 0.52
    section.rotation.y = parts > 1 ? a : 0
    if (parts > 1)
      section.position.set((((i - 1) * w) / 6) * (1 + Math.cos(a)), 0, (-Math.abs(Math.sin(a)) * w) / 6)
    const body = new THREE.Mesh(new THREE.BoxGeometry(w / parts, h, depth), base)
    body.position.z = -depth / 2
    const geometry = new THREE.PlaneGeometry(w / parts, h)
    const uv = geometry.attributes.uv
    for (let j = 0; j < uv.count; j++) uv.setX(j, (i + uv.getX(j)) / parts)
    const face = new THREE.Mesh(geometry, ink)
    face.position.z = 0.002
    section.add(body, face)
    board.add(section)
  }
  if (id === "calendar") {
    const stand = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.02), base)
    stand.rotation.x = -0.48
    stand.position.set(0, (h * (1 - Math.cos(0.48))) / 2, (-h * Math.sin(0.48)) / 2)
    board.add(stand)
    for (let i = 0; i < 22; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.065, 0.012, 8, 20),
        new THREE.MeshStandardMaterial({ color: 0x333333 }),
      )
      ring.rotation.y = Math.PI / 2
      ring.position.set(((i - 10.5) * w) / 23, h / 2, 0)
      board.add(ring)
    }
  }
  if (id === "banner" && spec.eyelets) {
    const radius = Math.min(0.042, Math.min(w, h) * 0.07)
    const hole = new THREE.MeshStandardMaterial({ color: 0x555555 })
    const metal = new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 0.4 })
    const put = (x: number, y: number) => {
      const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.28 * radius, 8, 24), metal)
      mesh.position.set(x, y, 0.007)
      const dark = new THREE.Mesh(new THREE.CircleGeometry(radius, 24), hole)
      dark.position.set(x, y, 0.006)
      board.add(mesh, dark)
    }
    const x = w / 2 - 1.6 * radius,
      y = h / 2 - 1.6 * radius
    const nx = Math.ceil(spec.w / (spec.eyelets * 10)),
      ny = Math.ceil(spec.h / (spec.eyelets * 10))
    for (const sign of [-1, 1]) {
      for (let i = 0; i <= nx; i++) put(x * ((2 * i) / nx - 1), sign * y)
      for (let i = 1; i < ny; i++) put(sign * x, y * ((2 * i) / ny - 1))
    }
  }
  return { board, tex, w, h }
}
export function ContributionWorlds({ file, spec }: { file: Art; spec: Spec }) {
  const ref = useRef<HTMLCanvasElement>(null),
    api = useRef<Control | null>(null)
  const [page, setPage] = useState(1),
    [model, setModel] = useState<{ cv: HTMLCanvasElement; pages: number }>()
  const [failed, setFailed] = useState(false),
    [flat, setFlat] = useState(false)
  const reduce = useReducedMotion()
  useEffect(() => {
    const controller = new AbortController()
    setModel(undefined)
    setFailed(false)
    raster(file, page, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setModel(result)
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true)
      })
    return () => controller.abort()
  }, [file.id, page])
  const laminated = spec.options.includes("laminate")
  useEffect(() => {
    const cv = ref.current
    if (!model || !cv || flat) return
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true })
    } catch {
      setFlat(true)
      return
    }
    const { board, tex, w, h } = build(spec, model.cv)
    const scene = new THREE.Scene()
    const sun = new THREE.DirectionalLight(0xfffaf5, 1.35)
    sun.position.set(-2, 4, 5)
    scene.add(board, new THREE.HemisphereLight(0xffffff, 0xeeeef3, 2.1), sun)
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 80)
    camera.position.set(2, 1.5, 7)
    const controls = new OrbitControls(camera, cv)
    controls.enablePan = false
    controls.minZoom = 0.5
    controls.maxZoom = 4
    controls.enableDamping = !reduce
    controls.maxAzimuthAngle = 1.53
    controls.minAzimuthAngle = -1.53
    controls.minPolarAngle = 0.12
    controls.maxPolarAngle = 3.02
    controls.update()
    controls.saveState()
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    let frame = 0
    function render() {
      frame = 0
      controls.update()
      renderer.render(scene, camera)
    }
    function kick() {
      if (!frame) frame = requestAnimationFrame(render)
    }
    controls.addEventListener("change", kick)
    const resize = new ResizeObserver(() => {
      const aspect = cv.clientWidth / Math.max(1, cv.clientHeight)
      if (!aspect) return
      const size = Math.max((w + 0.38) / aspect, h + 0.45) * 0.61
      Object.assign(camera, { left: -size * aspect, right: size * aspect, top: size, bottom: -size })
      camera.updateProjectionMatrix()
      renderer.setSize(cv.clientWidth, cv.clientHeight, false)
      kick()
    })
    resize.observe(cv)
    api.current = {
      reset() {
        controls.reset()
        kick()
      },
      zoom(f) {
        camera.zoom = Math.max(0.5, Math.min(4, camera.zoom * f))
        camera.updateProjectionMatrix()
        kick()
      },
      turn(x, y) {
        const arm = new THREE.Spherical().setFromVector3(camera.position)
        arm.theta += x
        arm.phi += y
        camera.position.setFromSpherical(arm)
        controls.update()
        kick()
      },
    }
    return () => {
      resize.disconnect()
      controls.dispose()
      cancelAnimationFrame(frame)
      api.current = null
      board.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose()
          o.material.dispose()
        }
      })
      tex.dispose()
      renderer.dispose()
    }
  }, [model, flat, spec.product, spec.w, spec.h, spec.eyelets, laminated, reduce])
  if (failed)
    return (
      <p className="note">Макет сохранён. Предпросмотр недоступен. Проверьте исходный файл перед заказом.</p>
    )
  if (!model || !spec.w || !spec.h)
    return <div className="loading">{model ? "Укажите размеры" : "Готовим макет…"}</div>
  return (
    <div className="preview">
      {flat ? (
        <img alt="Предпросмотр макета" src={model.cv.toDataURL()} />
      ) : (
        <>
          <canvas
            ref={ref}
            tabIndex={0}
            aria-label="Макет в 3D. Вращение стрелками, масштаб плюс и минус, сброс нулём."
            onKeyDown={(e) => {
              const dir: Record<string, [number, number]> = {
                ArrowLeft: [-0.2, 0],
                ArrowRight: [0.2, 0],
                ArrowUp: [0, -0.2],
                ArrowDown: [0, 0.2],
              }
              if (dir[e.key]) api.current?.turn(...dir[e.key])
              else if (e.key === "0") api.current?.reset()
              else if (["+", "=", "-"].includes(e.key)) api.current?.zoom(e.key === "-" ? 0.8 : 1.25)
              else return
              e.preventDefault()
            }}
          />
          <div className="tools">
            <span>
              <Move3d />
              Вращайте макет
            </span>
            <button aria-label="Уменьшить" onClick={() => api.current?.zoom(0.8)}>
              <Minus />
            </button>
            <button aria-label="Приблизить" onClick={() => api.current?.zoom(1.25)}>
              <Plus />
            </button>
            <button aria-label="Сбросить вид" onClick={() => api.current?.reset()}>
              <RotateCcw />
            </button>
          </div>
        </>
      )}
      {model.pages > 1 && (
        <div className="tools">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Назад
          </button>
          {page} / {model.pages}
          <button disabled={page >= model.pages} onClick={() => setPage(page + 1)}>
            Далее
          </button>
        </div>
      )}
      {Math.abs(model.cv.width / model.cv.height / (spec.w / spec.h) - 1) > 0.055 && (
        <p className="note">
          Пропорции отличаются. На модели изображение растянуто. В печать передаётся исходный файл.
        </p>
      )}
    </div>
  )
}
