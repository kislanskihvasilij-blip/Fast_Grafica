import { useState } from "react"
import {
  ArrowUpRight,
  Calculator,
  Upload,
  Search,
  LayoutGrid,
  Layers,
  Scan,
  Sticker,
  Image as ImageIcon,
  X,
} from "lucide-react"
import { products, money, categories, normalize, type Shop } from "@/lib/shop"
import { productPath } from "@/lib/seo"

// Read the generated HTML before React takes over. The user's city and
// current price list supersede these values as soon as the API responds.
const initialPrices = new Map(
  Array.from(
    document.querySelectorAll<HTMLElement>(".product[data-price]"),
    ({ dataset }) => [dataset.product, Number(dataset.price)] as const,
  ),
)
const icons = [LayoutGrid, Layers, Scan, ImageIcon, Sticker]
export function Catalog({
  shop,
  productOpen,
  prepare,
  pick,
  calculate,
  upload,
}: {
  shop: Shop | null
  productOpen: boolean
  prepare: () => void
  pick: (id: string) => void
  calculate: () => void
  upload: () => void
}) {
  const [group, setGroup] = useState(0),
    [search, setSearch] = useState("")
  const Heading = productOpen ? "div" : "h1"
  const visible = products.filter(
    (p) =>
      (!group || p.groups.includes(group)) &&
      normalize(p.name + " " + (p.keywords || "")).includes(normalize(search)),
  )
  return (
    <main className="wrap">
      <section className="hero">
        <img
          src="/print.webp"
          width="1536"
          height="1024"
          alt="Журнал Forma, образцы цвета, визитки и стикеры"
          fetchPriority="high"
        />
        <div className="hero-copy">
          <Heading className="hero-heading">
            Печать онлайн
            <br />
            <span>по всей России</span>
          </Heading>
          <p>
            Рассчитайте стоимость печати и доставки. Загрузите готовый макет или закажите дизайн от{" "}
            {money(shop?.rates.services.design ?? 500)}.
          </p>
          <div className="actions" onPointerEnter={prepare} onFocus={prepare}>
            <button className="btn primary" onClick={calculate}>
              <Calculator />
              Рассчитать заказ
            </button>
            <button className="btn secondary" onClick={upload}>
              <Upload />
              Загрузить макет
            </button>
          </div>
        </div>
      </section>
      <section id="catalog">
        <div className="catalog-title">
          <h2>Каталог продукции</h2>
          <label className="search">
            <Search />
            <input
              placeholder="Поиск по каталогу"
              aria-label="Поиск по каталогу"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button aria-label="Очистить" onClick={() => setSearch("")}>
                <X size={17} />
              </button>
            )}
          </label>
        </div>
        <div className="filters">
          {categories.map((c, i) => {
            const Icon = icons[i]
            return (
              <button key={c} aria-pressed={group === i} onClick={() => setGroup(i)}>
                <Icon />
                {c}
              </button>
            )
          })}
        </div>
        <div className="shelf" onFocus={prepare}>
          {visible.map((p) => {
            const price = shop ? shop.catalog[p.id]?.price : initialPrices.get(p.id)
            return (
              <a
                key={p.id}
                className="product"
                href={productPath(p.id)}
                onPointerDown={prepare}
                onClick={(event) => {
                  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0)
                    return
                  event.preventDefault()
                  pick(p.id)
                }}
              >
                <div className="between">
                  <h3>{p.name}</h3>
                  <span>
                    <ArrowUpRight />
                  </span>
                </div>
                <div className="price">
                  {price !== undefined ? (
                    <>
                      {money(price)}{" "}
                      <small>
                        {" "}
                        / {p.wide ? p.sizes[0][0] / 10 + " × " + p.sizes[0][1] / 10 + " см" : p.qty + " шт."}
                      </small>
                    </>
                  ) : shop ? (
                    "Недоступно"
                  ) : (
                    "Расчёт цены…"
                  )}
                </div>
                <img src={"/" + p.id + ".webp"} alt="" width="512" height="342" loading="lazy" />
              </a>
            )
          })}
        </div>
        {!visible.length && (
          <div className="empty">
            <Search />
            По вашему запросу ничего не найдено
            <button
              className="link"
              onClick={() => {
                setSearch("")
                setGroup(0)
              }}
            >
              Показать весь каталог
            </button>
          </div>
        )}
      </section>
    </main>
  )
}
