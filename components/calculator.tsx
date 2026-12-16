import { lazy, Suspense, useState, useEffect } from "react"
import { Upload, FileCheck2, ShoppingCart, MapPin, Plus, Minus, ArrowRight } from "lucide-react"
import {
  product,
  products,
  type Quote,
  designLevels,
  hasDesign,
  hasBrief,
  tier,
  initial,
  valid,
  extras,
  grommets,
  money,
  services,
  type Extra,
  type Spec,
  type Shop,
} from "@/lib/shop"
const Model = lazy(() => import("./ui/contribution-worlds").then((m) => ({ default: m.ContributionWorlds })))

export function Uploader({ upload }: { upload: (f: File) => void }) {
  const [hover, setHover] = useState(false)
  return (
    <label
      className={"drop" + (hover ? " drag" : "")}
      onDragOver={(e) => {
        e.preventDefault()
        setHover(true)
      }}
      onDragLeave={() => setHover(false)}
      onDrop={(e) => {
        e.preventDefault()
        setHover(false)
        const file = e.dataTransfer.files[0]
        if (file) upload(file)
      }}
    >
      <Upload />
      <b>Загрузить макет</b>
      <span>PDF, JPG или PNG до 30 МБ</span>
      <input
        type="file"
        aria-label="Загрузить макет"
        accept=".jpg,.jpeg,.png,.pdf"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) upload(f)
          e.target.value = ""
        }}
      />
    </label>
  )
}
export function FileChoice({
  shop,
  upload,
  choose,
}: {
  shop: Shop
  upload: (file: File) => void
  choose: (id: string) => void
}) {
  return (
    <>
      <Uploader upload={upload} />
      {!!shop.files.length && (
        <label>
          Сохранённые макеты
          <select value="" onChange={(e) => choose(e.target.value)}>
            <option value="" disabled>
              Выберите файл
            </option>
            {shop.files.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </label>
      )}
    </>
  )
}

type Props = {
  shop: Shop
  spec: Spec
  update: (val: Spec) => void
  upload: (file: File) => void
  save: () => void
  edit: boolean
  view: (id: string) => void
  city: () => void
}
function useQuote(s: Spec, city: string) {
  const key = JSON.stringify({ city, spec: { ...s, art: "", notes: "" } })
  const [result, setResult] = useState<{ key: string; quote: Quote | null; failed?: boolean }>()
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const response = await fetch("/api/quote", {
          method: "POST",
          headers: { "X-Fast-Grafica": "1", "Content-Type": "application/json" },
          body: key,
          signal: controller.signal,
        })
        if (!response.ok) throw Error()
        const { quote } = await response.json()
        if (!controller.signal.aborted) setResult({ key, quote })
      } catch {
        if (!controller.signal.aborted) setResult({ key, quote: null, failed: true })
      }
    }, 100)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [key, retry])
  return {
    result: result?.key === key ? result : undefined,
    reload: () => {
      setResult(undefined)
      setRetry((v) => v + 1)
    },
  }
}
export function Calculator({ shop, spec: s, update, upload, save, edit, view, city }: Props) {
  const p = product(s.product),
    file = shop.files.find((f) => f.id === s.art),
    { result, reload } = useQuote(s, shop.city),
    q = result?.quote
  const level = s.options.find((k) => designLevels.includes(k))
  const wantsDesign = hasDesign(s)
  const patch = (val: Partial<Spec>) => update({ ...s, ...val })
  const pct = tier(shop.turnover, shop.rates)
  const option = (id: Extra) => {
    const selected = s.options.includes(id)
    return (
      <label key={id} className="check">
        <input
          type="checkbox"
          checked={selected}
          onChange={() => {
            let options = s.options.filter((k) => k !== id)
            if (!selected) {
              options.push(id)
              if (id === "weed" && !options.includes("contour")) options.push("contour")
            } else if (id === "contour") options = options.filter((k) => k !== "weed")
            patch({ options })
          }}
        />
        {extras[id]}
        {services.includes(id) && <small>+{money(shop.rates.services[id])}</small>}
      </label>
    )
  }
  return (
    <div className="calc-grid">
      <div className="stack form-options">
        <label>
          Продукция
          <select
            value={p.id}
            onChange={(e) => {
              const id = e.target.value
              view(id)
              update({ ...initial(product(id), s.art), notes: s.notes })
            }}
          >
            {products.map((x) => (
              <option value={x.id} key={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
        {p.wide ? (
          <div className="two">
            {(["w", "h"] as const).map((k) => (
              <label key={k}>
                {k === "w" ? "Ширина" : "Высота"}, мм
                <input
                  type="number"
                  min={100}
                  max={10000}
                  value={s[k] || ""}
                  onChange={(e) => patch({ [k]: Number(e.target.value) })}
                />
              </label>
            ))}
          </div>
        ) : (
          <label>
            {p.id === "booklet" ? "Размер в развороте, два сгиба" : "Формат"}
            <select
              value={s.w + "x" + s.h}
              onChange={(e) => {
                const [w, h] = e.target.value.split("x").map(Number)
                patch({ w, h })
              }}
            >
              {p.sizes.map(([w, h]) => (
                <option key={w + "x" + h} value={w + "x" + h}>
                  {w} × {h} мм
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Материал
          <select value={s.material} onChange={(e) => patch({ material: +e.target.value })}>
            {p.materials.map((m, i) => (
              <option key={m} value={i}>
                {m}
              </option>
            ))}
          </select>
        </label>
        <div className="quantity">
          <label htmlFor="qty">Тираж, шт.</label>
          <div>
            <button
              aria-label="Уменьшить тираж"
              disabled={s.qty <= 1}
              onClick={() => patch({ qty: s.qty - 1 })}
            >
              <Minus />
            </button>
            <input
              id="qty"
              type="number"
              min={1}
              max={p.wide ? 500 : 100000}
              value={s.qty || ""}
              onChange={(e) => patch({ qty: Number(e.target.value) })}
            />
            <button aria-label="Увеличить тираж" onClick={() => patch({ qty: s.qty + 1 })}>
              <Plus />
            </button>
          </div>
        </div>
        <fieldset>
          <legend>Обработка</legend>
          {p.options.map(option)}
          {p.id === "banner" && (
            <label>
              Люверсы по периметру
              <select value={s.eyelets} onChange={(e) => patch({ eyelets: +e.target.value })}>
                {[0, 20, 30, 50, 100].map((n) => (
                  <option key={n} value={n}>
                    {n ? "Шаг " + n + " см" : "Без люверсов"}
                  </option>
                ))}
              </select>
              {s.eyelets > 0 && (
                <small>
                  {grommets(s)} шт. на баннер, по {money(shop.rates.finishing.eyelet)}
                </small>
              )}
            </label>
          )}
        </fieldset>
        <fieldset>
          <legend>Помощь с макетом</legend>
          <label>
            Разработка макета
            <select
              value={level || ""}
              onChange={(e) => {
                const options = s.options.filter((k) => !designLevels.includes(k))
                if (e.target.value) options.push(e.target.value as Extra)
                patch({ options })
              }}
            >
              <option value="">Свой готовый макет · 0 ₽</option>
              {designLevels.map((key) => (
                <option key={key} value={key}>
                  {extras[key]} · {money(shop.rates.services[key])}
                </option>
              ))}
            </select>
          </label>
          <small className="mt-2 mb-2">
            {level === "design"
              ? "Текст, логотип и простая компоновка по образцу."
              : level === "layout"
                ? "Индивидуальная вёрстка с подбором шрифтов и изображений."
                : level === "creative"
                  ? "Разработка концепции, графики и нескольких блоков с нуля."
                  : "Разработка от " +
                    money(shop.rates.services.design) +
                    ". Готовый макет можно загрузить бесплатно."}
          </small>
          {option("check")}
          {option("consult")}
        </fieldset>
        <label>
          {wantsDesign ? "Задание дизайнеру" : "Комментарий к заказу"}
          <textarea
            rows={2}
            maxLength={800}
            placeholder={
              wantsDesign ? "Укажите текст, цвета и пожелания к оформлению" : "Пожелания к печати и обработке"
            }
            value={s.notes}
            onChange={(e) => patch({ notes: e.target.value })}
          />
        </label>
      </div>
      <div className="stack summary">
        {file ? (
          <>
            <Suspense fallback={<div className="loading">Готовим модель…</div>}>
              <Model key={file.id} file={file} spec={s} />
            </Suspense>
            <div className="file">
              <FileCheck2 />
              <span>{file.name}</span>
              <button className="link" onClick={() => patch({ art: "" })}>
                Заменить
              </button>
            </div>
          </>
        ) : (
          <>
            <img className="sample" src={"/" + p.id + ".webp"} alt={p.name} />
            {wantsDesign && (
              <p className="muted">Можно приложить образец или оставить только задание дизайнеру.</p>
            )}
            <FileChoice shop={shop} upload={upload} choose={(art) => patch({ art })} />
          </>
        )}
        <div className="cost stack">
          <button className="location link" onClick={city}>
            <MapPin />
            {shop.city}
            <ArrowRight />
          </button>
          {q ? (
            <>
              <div className="between">
                Печать <b>{money(q.print)}</b>
              </div>
              {q.artwork > 0 && (
                <div className="between">
                  Разработка макета<b>{money(q.artwork)}</b>
                </div>
              )}
              {q.finishing > q.artwork && (
                <div className="between">
                  Обработка и услуги<b>{money(q.finishing - q.artwork)}</b>
                </div>
              )}
              {pct > 0 && (
                <div className="between">
                  Ваша скидка<b>{pct}%</b>
                </div>
              )}
              <div className="between total">
                Без доставки
                <strong>{money(q.price - Math.round(((q.price - q.artwork) * pct) / 100))}</strong>
              </div>
              <p className="muted">
                {q.local ? "Местная печать" : "Отправка из города " + q.city} · {q.name}
                {shop.demo ? " · тестовый расчёт" : ""}
              </p>
            </>
          ) : (
            <div role="status">
              {valid(s) && !result ? (
                "Рассчитываем стоимость…"
              ) : result?.failed ? (
                <button className="link" onClick={reload}>
                  Повторить расчёт
                </button>
              ) : valid(s) ? (
                "Нет подходящих исполнителей. Измените параметры заказа."
              ) : (
                "Проверьте тираж (от 1 до " +
                (p.wide ? "500) и размеры (100–10 000 мм, короткая сторона до 3 200 мм)." : "100 000).")
              )}
            </div>
          )}
          <button disabled={!q || (!file && !hasBrief(s))} className="btn primary" onClick={save}>
            <ShoppingCart />
            {edit ? "Сохранить изменения" : "В корзину"}
          </button>
          {!file && !hasBrief(s) && (
            <p className="muted text-center">
              {wantsDesign
                ? "Опишите задачу минимум в 10 символах"
                : "Загрузите макет или закажите разработку"}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
