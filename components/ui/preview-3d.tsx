// Adapted from the supplied ContributionWorlds. Each board represents a printed product.
import { useEffect, useRef } from "react"
import * as THREE from "three"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js"
import { Minus, Plus, RotateCcw, Move3d } from "lucide-react"
import type { Spec } from "@/lib/shop"

type Shape = Pick<Spec, "product" | "w" | "h" | "eyelets"> & { laminated: boolean }
function build(spec: Shape, source: HTMLCanvasElement) {
  const board = new THREE.Group(),
    id = spec.product
  const w = (spec.w / Math.max(spec.w, spec.h)) * 3,
    h = (spec.h / Math.max(spec.w, spec.h)) * 3
  const depth = id === "canvas" ? 0.15 : id === "cards" || id === "flyer" ? 0.1 : 0.016
  const base = new THREE.MeshStandardMaterial({ color: 0xfffdf5, roughness: 0.7 })
  const tex = new THREE.CanvasTexture(source)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = matchMedia("(pointer: coarse)").matches ? 4 : 8
  const ink = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: spec.laminated ? 0.25 : 0.84,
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
    const rings = new THREE.InstancedMesh(
      new THREE.TorusGeometry(0.065, 0.012, 8, 20),
      new THREE.MeshStandardMaterial({ color: 0x333333 }),
      22,
    )
    const transform = new THREE.Matrix4().makeRotationY(Math.PI / 2)
    for (let i = 0; i < rings.count; i++) {
      rings.setMatrixAt(i, transform.setPosition(((i - 10.5) * w) / 23, h / 2, 0))
    }
    board.add(rings)
  }
  if (id === "banner" && spec.eyelets) {
    const radius = Math.min(0.042, Math.min(w, h) * 0.07)
    const x = w / 2 - 1.6 * radius,
      y = h / 2 - 1.6 * radius
    const nx = Math.ceil(spec.w / (spec.eyelets * 10)),
      ny = Math.ceil(spec.h / (spec.eyelets * 10))
    const count = 2 * (nx + ny)
    const rings = new THREE.InstancedMesh(
      new THREE.TorusGeometry(radius, 0.28 * radius, 8, 24),
      new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 0.4 }),
      count,
    )
    const holes = new THREE.InstancedMesh(
      new THREE.CircleGeometry(radius, 24),
      new THREE.MeshStandardMaterial({ color: 0x555555 }),
      count,
    )
    const transform = new THREE.Matrix4()
    let index = 0
    const put = (x: number, y: number) => {
      rings.setMatrixAt(index, transform.setPosition(x, y, 0.007))
      holes.setMatrixAt(index, transform.setPosition(x, y, 0.006))
      index++
    }
    for (const sign of [-1, 1]) {
      for (let i = 0; i <= nx; i++) put(x * ((2 * i) / nx - 1), sign * y)
      for (let i = 1; i < ny; i++) put(sign * x, y * ((2 * i) / ny - 1))
    }
    board.add(rings, holes)
  }
  return { board, tex, w, h }
}

function createViewer(cv: HTMLCanvasElement, fallback: () => void) {
  const renderer = new THREE.WebGLRenderer({
    canvas: cv,
    antialias: true,
    alpha: true,
    powerPreference: "low-power",
  })
  const coarse = matchMedia("(pointer: coarse)").matches
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, coarse ? 1.5 : 2))
  const scene = new THREE.Scene()
  const sun = new THREE.DirectionalLight(0xfffaf5, 1.35)
  sun.position.set(-2, 4, 5)
  scene.add(new THREE.HemisphereLight(0xffffff, 0xeeeef3, 2.1), sun)
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 80)
  camera.position.set(2, 1.5, 7)
  const controls = new OrbitControls(camera, cv)
  controls.enablePan = false
  controls.minZoom = 0.5
  controls.maxZoom = 4
  controls.maxAzimuthAngle = 1.53
  controls.minAzimuthAngle = -1.53
  controls.minPolarAngle = 0.12
  controls.maxPolarAngle = 3.02
  controls.update()
  controls.saveState()
  const motion = matchMedia("(prefers-reduced-motion: reduce)")
  function updateMotion() {
    controls.enableDamping = !motion.matches
  }
  updateMotion()
  motion.addEventListener("change", updateMotion)

  let model: ReturnType<typeof build> | undefined
  function removeBoard() {
    if (!model) return
    scene.remove(model.board)
    const materials = new Set<THREE.Material>()
    model.board.traverse((o) => {
      if (o instanceof THREE.InstancedMesh) o.dispose()
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose()
        materials.add(o.material)
      }
    })
    materials.forEach((material) => material.dispose())
    model.tex.dispose()
    model = undefined
  }

  let frame = 0
  let visible = typeof IntersectionObserver === "undefined"
  function render() {
    frame = 0
    if (!visible || !model) return
    controls.update()
    renderer.render(scene, camera)
  }
  function kick() {
    if (visible && !frame) frame = requestAnimationFrame(render)
  }
  function fit() {
    const { clientWidth: width, clientHeight: height } = cv
    if (!width || !height || !model) return
    const aspect = width / height
    const size = Math.max((model.w + 0.38) / aspect, model.h + 0.45) * 0.61
    Object.assign(camera, { left: -size * aspect, right: size * aspect, top: size, bottom: -size })
    camera.updateProjectionMatrix()
    kick()
  }
  const resize = new ResizeObserver(() => {
    renderer.setSize(cv.clientWidth, cv.clientHeight, false)
    fit()
  })
  resize.observe(cv)
  const observer = visible
    ? null
    : new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting
        kick()
      })
  observer?.observe(cv)
  controls.addEventListener("change", kick)
  cv.addEventListener("webglcontextlost", fallback)

  return {
    update(spec: Shape, source: HTMLCanvasElement) {
      removeBoard()
      model = build(spec, source)
      scene.add(model.board)
      fit()
    },
    reset() {
      controls.reset()
      kick()
    },
    zoom(f: number) {
      camera.zoom = Math.max(0.5, Math.min(4, camera.zoom * f))
      camera.updateProjectionMatrix()
      kick()
    },
    turn(x: number, y: number) {
      const arm = new THREE.Spherical().setFromVector3(camera.position)
      arm.theta += x
      arm.phi += y
      camera.position.setFromSpherical(arm)
      controls.update()
      kick()
    },
    dispose() {
      resize.disconnect()
      observer?.disconnect()
      motion.removeEventListener("change", updateMotion)
      cv.removeEventListener("webglcontextlost", fallback)
      controls.removeEventListener("change", kick)
      controls.dispose()
      cancelAnimationFrame(frame)
      removeBoard()
      renderer.dispose()
    },
  }
}

type Props = { source: HTMLCanvasElement; spec: Spec; fallback: () => void }
export function Model({ source, spec, fallback }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const api = useRef<ReturnType<typeof createViewer> | null>(null)
  useEffect(() => {
    try {
      api.current = createViewer(ref.current!, fallback)
    } catch {
      fallback()
    }
    return () => {
      api.current?.dispose()
      api.current = null
    }
  }, [fallback])
  const { product, w, h, eyelets } = spec
  const laminated = spec.options.includes("laminate")
  useEffect(() => {
    api.current?.update({ product, w, h, eyelets, laminated }, source)
  }, [source, product, w, h, eyelets, laminated, fallback])
  return (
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
  )
}
