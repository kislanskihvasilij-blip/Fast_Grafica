export const categories = [
  "Все товары",
  "Полиграфия",
  "Широкоформатная печать",
  "Интерьерная печать",
  "Наклейки",
]
export const cities = [
  "Москва",
  "Санкт-Петербург",
  "Краснодар",
  "Казань",
  "Новосибирск",
  "Екатеринбург",
  "Уфа",
  "Самара",
  "Нижний Новгород",
  "Ростов-на-Дону",
  "Воронеж",
  "Пермь",
  "Владивосток",
  "Сочи",
  "Омск",
  "Красноярск",
]
export const extras = {
  laminate: "Ламинация",
  cut: "Резка в размер",
  contour: "Контурная резка",
  weed: "Выборка плёнки",
  mount: "Монтажная плёнка",
  hem: "Проклейка краёв",
  frame: "Натяжка на подрамник",
  back: "Печать на обороте",
  check: "Проверка макета",
  consult: "Консультация менеджера",
  design: "Простой макет",
  layout: "Макет средней сложности",
  creative: "Сложный макет",
}
export type Extra = keyof typeof extras
export const designLevels: Extra[] = ["design", "layout", "creative"]
export const services: Extra[] = ["check", "consult", ...designLevels]
export function hasDesign(s: Spec) {
  return s.options.some((k) => designLevels.includes(k))
}
export function hasBrief(s: Spec) {
  return hasDesign(s) && s.notes.trim().length >= 10
}
export const defaultCity = "Краснодар"
export interface Product {
  id: string
  name: string
  groups: number[]
  qty: number
  sizes: [number, number][]
  materials: string[]
  options: Extra[]
  wide?: boolean
  keywords?: string
}
const paper = ["Мелованная · 150 г/м²", "Матовая · 200 г/м²", "Плотная · 300 г/м²"]
const adhesive: Extra[] = ["laminate", "cut", "contour", "weed", "mount"]
export const products: Product[] = [
  {
    id: "cards",
    name: "Визитки",
    groups: [1],
    qty: 100,
    sizes: [
      [90, 50],
      [85, 55],
      [90, 55],
    ],
    materials: ["Картон · 300 г/м²", "Картон · 350 г/м²", "Дизайнерская бумага"],
    options: ["back", "laminate"],
  },
  {
    id: "stickers",
    name: "Наклейки",
    keywords: "стикеры стикерпаки",
    groups: [4, 3],
    qty: 50,
    sizes: [
      [50, 50],
      [70, 70],
      [100, 100],
      [90, 50],
    ],
    materials: ["Белая плёнка", "Прозрачная плёнка", "Голографическая плёнка"],
    options: adhesive,
  },
  {
    id: "banner",
    name: "Баннеры",
    groups: [2],
    qty: 1,
    wide: true,
    sizes: [[1000, 1000]],
    materials: ["Frontlit · 440 г/м²", "Литой · 510 г/м²", "Блокаут · 610 г/м²"],
    options: ["cut", "hem"],
    keywords: "люверсы наружная реклама",
  },
  {
    id: "booklet",
    name: "Буклеты",
    groups: [1],
    qty: 50,
    sizes: [
      [297, 210],
      [420, 297],
    ],
    materials: paper,
    options: ["laminate", "back"],
    keywords: "лифлеты",
  },
  {
    id: "film",
    name: "Плёнка",
    groups: [2, 3, 4],
    qty: 1,
    wide: true,
    sizes: [[1000, 1000]],
    materials: ["Белая матовая", "Белая глянцевая", "Прозрачная"],
    options: adhesive,
    keywords: "самоклеящаяся винил",
  },
  {
    id: "canvas",
    name: "Печать на холсте",
    groups: [3],
    qty: 1,
    wide: true,
    sizes: [[400, 600]],
    materials: ["Синтетический холст", "Хлопковый холст", "Льняной холст"],
    options: ["frame", "cut"],
    keywords: "картины фото",
  },
  {
    id: "flyer",
    name: "Листовки",
    groups: [1],
    qty: 100,
    sizes: [
      [148, 210],
      [210, 297],
      [100, 210],
    ],
    materials: paper,
    options: ["back", "laminate"],
    keywords: "флаеры",
  },
  {
    id: "calendar",
    name: "Календари",
    groups: [1],
    qty: 10,
    sizes: [
      [210, 148],
      [297, 210],
    ],
    materials: ["Картон · 250 г/м²", "Картон · 300 г/м²"],
    options: ["laminate"],
    keywords: "настольные",
  },
  {
    id: "poster",
    name: "Постеры",
    groups: [2, 3],
    qty: 1,
    wide: true,
    sizes: [[420, 594]],
    materials: ["Постерная бумага", "Фотобумага", "Сатин"],
    options: ["laminate", "cut"],
    keywords: "плакаты афиши",
  },
]
export function product(id: string) {
  const p = products.find((p) => p.id === id)
  if (!p) throw Error("Нет такого товара")
  return p
}
export interface Spec {
  product: string
  qty: number
  w: number
  h: number
  material: number
  options: Extra[]
  eyelets: number
  art: string
  notes: string
}
export function initial(p: Product, art = ""): Spec {
  return {
    product: p.id,
    qty: p.qty,
    w: p.sizes[0][0],
    h: p.sizes[0][1],
    material: 0,
    options: [],
    eyelets: 0,
    art,
    notes: "",
  }
}
export function valid(s: Spec) {
  const p = products.find((p) => p.id === s.product)
  if (
    !p ||
    !p.materials[s.material] ||
    !Number.isInteger(s.material) ||
    !Number.isInteger(s.qty) ||
    s.qty < 1 ||
    s.qty > (p.wide ? 500 : 100000)
  )
    return false
  if (
    p.wide
      ? ![s.w, s.h].every((n) => Number.isInteger(n) && n >= 100 && n <= 10000) || Math.min(s.w, s.h) > 3200
      : !p.sizes.some(([w, h]) => w === s.w && h === s.h)
  )
    return false
  if (s.eyelets !== 0 && (p.id !== "banner" || ![20, 30, 50, 100].includes(s.eyelets))) return false
  return (
    new Set(s.options).size === s.options.length &&
    s.options.filter((k) => designLevels.includes(k)).length <= 1 &&
    s.options.every((o) => p.options.includes(o) || services.includes(o)) &&
    (!s.options.includes("weed") || s.options.includes("contour"))
  )
}
export type Vendor = {
  name: string
  city: string
  ships: boolean
  setup: number
  minimum: number
  rates: Record<string, number>
  exclude?: string[]
}
export type Rates = {
  vendors: Vendor[]
  markupPercent: number
  materials: [number, number, number]
  finishing: {
    laminateWide: number
    laminate: number
    cut: number
    contour: number
    weed: number
    mount: number
    hem: number
    frame: number
    back: number
    eyelet: number
  }
  shipping: { local: number; remote: number }
  services: Record<string, number>
  levels: [number, number][]
}
export const normalize = (s: string) => s.toLowerCase().replaceAll("ё", "е").trim().replace(/\s+/g, " ")
export const money = (n: number) => new Intl.NumberFormat("ru-RU").format(n) + " ₽"
export function tier(total: number, r: Pick<Rates, "levels">) {
  return Math.max(0, ...r.levels.filter(([limit]) => total >= limit).map(([, pct]) => pct))
}
export function grommets(s: Spec) {
  return s.eyelets ? 2 * (Math.ceil(s.w / (10 * s.eyelets)) + Math.ceil(s.h / (10 * s.eyelets))) : 0
}
// Public calculator observations and supported formats are documented in docs/pricing.md.
type Point = [number, number]
function curve(n: number, points: Point[]) {
  let last: Point = [0, 0]
  for (const point of points) {
    if (n <= point[0]) return last[1] + ((point[1] - last[1]) * (n - last[0])) / (point[0] - last[0])
    last = point
  }
  return (n * last[1]) / last[0]
}
function reference(s: Spec) {
  const n = s.qty
  switch (s.product) {
    case "cards":
      if (s.w !== 90 || s.h !== 50) return 0
      if (s.material === 0) return n * 0.77
      return curve(n, [
        [100, 1376],
        [200, 1746],
        [300, 1981],
        [500, 2282],
        [1000, 2826],
      ])
    case "flyer": {
      // Scale the A5 baseline by sheet area for other sheet sizes.
      const sheet =
        s.material === 0
          ? curve(n, [
              [50, 2090],
              [100, 2547],
              [200, 3587],
              [300, 5166],
              [400, 6785],
              [500, 8391],
              [600, 10010],
              [700, 11456],
              [800, 13261],
            ])
          : curve(n, [
              [50, 2126],
              [100, 2610],
              [200, 3704],
              [300, 5340],
              [400, 7015],
              [500, 8677],
              [600, 10352],
              [700, 11848],
              [800, 13715],
            ])
      return (sheet * (s.w * s.h)) / (148 * 210)
    }
    case "poster":
      return (s.w * s.h * n * 89.02) / (420 * 594)
    case "calendar":
      return n * 246.13
    case "booklet":
      return (s.w * s.h * n * 14.775) / (420 * 297)
    case "stickers":
      return (s.w * s.h * n * 0.8) / (50 * 50)
    default:
      return 0
  }
}
export function quote(s: Spec, city: string, r: Rates) {
  if (!valid(s)) return null
  const p = product(s.product),
    area = (s.w * s.h) / 1e6
  const scale = p.wide ? area : (s.w * s.h) / (p.sizes[0][0] * p.sizes[0][1])
  const units = scale * s.qty
  const perimeter = ((2 * (s.w + s.h)) / 1000) * s.qty
  const f = r.finishing
  const extrasCost: Record<Extra, number> = {
    laminate: units * (p.wide ? f.laminateWide : f.laminate),
    cut: perimeter * f.cut,
    contour: perimeter * f.contour,
    weed: area * s.qty * f.weed,
    mount: area * s.qty * f.mount,
    hem: perimeter * f.hem,
    frame: perimeter * f.frame,
    back: units * f.back,
    check: r.services.check,
    consult: r.services.consult,
    design: r.services.design,
    layout: r.services.layout,
    creative: r.services.creative,
  }
  const roundUp = (value: number) => Math.ceil(Number(value.toFixed(7)))
  const finishing =
    s.options.reduce((n, k) => n + roundUp(extrasCost[k]), 0) + roundUp(grommets(s) * s.qty * f.eyelet)
  const offers = r.vendors.flatMap((v) => {
    const local = normalize(v.city) === normalize(city)
    if (
      (!local && !v.ships) ||
      !(v.rates[p.id] > 0) ||
      v.exclude?.some((x) => s.options.some((o) => o === x) || (x === "eyelets" && s.eyelets))
    )
      return []
    const cost = Math.max(v.minimum, roundUp(v.setup + units * v.rates[p.id] * r.materials[s.material]))
    return [{ name: v.name, city: v.city, local, cost }]
  })
  const best = offers.sort((a, b) => Number(b.local) - Number(a.local) || a.cost - b.cost)[0]
  if (!best) return null
  const { cost, ...vendor } = best
  const marked = roundUp((Math.max(cost, reference(s)) * (100 + r.markupPercent)) / 100)
  // 100 standard cards in Krasnodar have a fixed retail target. A smooth floor
  // prevents the 101st card or a premium stock from reducing the total.
  const krasnodarCards = normalize(city) === "краснодар" && p.id === "cards"
  const localFloor = krasnodarCards
    ? roundUp(
        (15 * Math.min(s.qty, 100) + (Math.max(0, s.qty - 100) * 0.77 * (100 + r.markupPercent)) / 100) *
          scale *
          r.materials[s.material],
      )
    : 0
  const fixed = krasnodarCards && s.w === 90 && s.h === 50 && s.material === 0 && s.qty === 100
  const print = fixed ? 1500 : Math.max(marked, localFloor)
  const artwork = s.options.filter((k) => designLevels.includes(k)).reduce((sum, k) => sum + r.services[k], 0)
  return { ...vendor, print, finishing, artwork, price: print + finishing }
}
export type Quote = NonNullable<ReturnType<typeof quote>>
export type Item = { id: string; spec: Spec }
export function totals(cart: Item[], city: string, rates: Rates, turnover: number) {
  const rows = cart.map((it) => ({ ...it, quote: quote(it.spec, city, rates) }))
  const sum = rows.reduce((n, row) => n + (row.quote?.price ?? 0), 0)
  const delivery = rows.length
    ? rows.every((row) => row.quote?.local)
      ? rates.shipping.local
      : rates.shipping.remote
    : 0
  const pct = tier(turnover, rates)
  const discount = Math.round(
    (rows.reduce((n, row) => n + (row.quote ? row.quote.price - row.quote.artwork : 0), 0) * pct) / 100,
  )
  return { rows, sum, delivery, pct, discount, total: sum - discount + delivery }
}
export interface Art {
  id: string
  name: string
  mime: string
  created: number
  size: number
}
export type Order = ReturnType<typeof totals> & {
  id: string
  created: number
  status: string
  city: string
  address: string
  phone: string
  recipient: string
  demo: boolean
}
export interface Shop {
  cloud?: boolean
  city: string
  user: null | { name: string; email: string }
  views: { product: string; created: number }[]
  orders: Order[]
  files: Art[]
  cart: Item[]
  rates: Pick<Rates, "levels" | "shipping" | "services"> & { finishing: { eyelet: number } }
  bill: ReturnType<typeof totals>
  catalog: Record<string, Quote | null>
  turnover: number
  demo: boolean
}
export function describe(s: Spec) {
  return [
    s.w + " × " + s.h + " мм",
    s.qty + " шт.",
    product(s.product).materials[s.material],
    ...s.options.map((o) => extras[o]),
    s.eyelets ? "Люверсы через " + s.eyelets + " см" : "",
  ]
    .filter(Boolean)
    .join(" · ")
}
