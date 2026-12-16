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
import { products, initial, money, quote, categories, normalize, type Shop } from "@/lib/shop"
const icons = [LayoutGrid, Layers, Scan, ImageIcon, Sticker]
export function Catalog({
  shop,
  pick,
  calculate,
  upload,
}: {
  shop: Shop | null
  pick: (id: string) => void
  calculate: () => void
  upload: () => void
}) {
  const [group, setGroup] = useState(0),
    [search, setSearch] = useState("")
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
          <h1>
            Печать онлайн
            <br />
            <span>по всей России</span>
          </h1>
          <p>
            От визиток до баннеров. Рассчитайте стоимость, загрузите макет и оформите заказ за пару минут.
          </p>
          <div className="actions">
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
        <div className="shelf">
          {visible.map((p) => {
            const q = shop && quote(initial(p), shop.city, shop.rates)
            return (
              <button key={p.id} className="product" onClick={() => pick(p.id)}>
                <div className="between">
                  <h3>{p.name}</h3>
                  <span>
                    <ArrowUpRight />
                  </span>
                </div>
                <div className="price">
                  {q ? (
                    <>
                      {money(q.price)}{" "}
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
              </button>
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
