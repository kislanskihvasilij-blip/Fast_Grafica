import { lazy, Suspense, useState, useEffect, useRef } from "react"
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
import { productIntro } from "@/lib/seo"
import "./order.css"
const Model = lazy(() => import("./ui/contribution-worlds").then((m) => ({ default: m.ContributionWorlds })))

export function Uploader({ upload, demo }: { upload: (f: File) => void; demo: boolean }) {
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
      {demo && <span>Для демоверсии используйте тестовый файл</span>}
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
      <Uploader upload={upload} demo={shop.demo} />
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
  city: () => void
}
function useQuote(s: Spec, shop: Shop) {
  const defaults = initial(product(s.product))
  const standard =
    s.qty === defaults.qty &&
    s.w === defaults.w &&
    s.h === defaults.h &&
    s.material === defaults.material &&
    !s.options.length &&
    !s.eyelets
  const key =
    standard || !valid(s) ? "" : JSON.stringify({ city: shop.city, spec: { ...s, art: "", notes: "" } })
  const [result, setResult] = useState<{ key: string; quote: Quote | null; failed?: boolean }>()
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    if (!key) return
    const controller = new AbortController()
    const timeout = setTimeout(() => {
      controller.abort()
      setResult({ key, quote: null, failed: true })
    }, 12000)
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
      } finally {
        clearTimeout(timeout)
      }
    }, 100)
    return () => {
      clearTimeout(timer)
      clearTimeout(timeout)
      controller.abort()
    }
  }, [key, retry])
  return {
    result: standard
      ? { quote: shop.catalog[s.product], failed: false }
      : result?.key === key
        ? result
        : undefined,
    reload: () => {
      setResult(undefined)
      setRetry((v) => v + 1)
    },
  }
}
function focusField(el: HTMLElement | null) {
  el?.focus({ preventScroll: true })
  el?.scrollIntoView({ block: "center" })
}
export function Calculator({ shop, spec: s, update, upload, save, edit, city }: Props) {
  const p = product(s.product),
    file = shop.files.find((f) => f.id === s.art),
    { result, reload } = useQuote(s, shop),
    q = result?.quote
  const design = useRef<HTMLSelectElement>(null)
  const brief = useRef<HTMLTextAreaElement>(null)
  const chooser = useRef<HTMLDivElement>(null)
  const form = useRef<HTMLDivElement>(null)
  const [replacing, setReplacing] = useState("")
  const choosingFile = file && replacing === file.id
  const level = s.options.find((k) => designLevels.includes(k))
  const wantsDesign = hasDesign(s)
  const patch = (val: Partial<Spec>) => update({ ...s, ...val })
  const pct = tier(shop.turnover, shop.rates)
  const price = q ? q.price - Math.round(((q.price - q.artwork) * pct) / 100) : 0
  const maxQty = p.wide ? 500 : 100000
  const qtyInvalid = !Number.isInteger(s.qty) || s.qty < 1 || s.qty > maxQty
  const sizeInvalid = (n: number) => !Number.isInteger(n) || n < 100 || n > 10000 || Math.min(s.w, s.h) > 3200
  const badSize = p.wide && (sizeInvalid(s.w) || sizeInvalid(s.h))
  const needsArt = !file && !hasBrief(s)
  const focusArt = () => {
    if (wantsDesign && !choosingFile) return focusField(brief.current)
    const input = chooser.current?.querySelector<HTMLInputElement>("input")
    if (!input) return
    focusField(input)
    if (!shop.files.length) input.click()
  }
  const nextStep =
    badSize || qtyInvalid
      ? {
          label: "Исправить",
          run: () =>
            focusField(form.current?.querySelector<HTMLInputElement>('[aria-invalid="true"]') ?? null),
        }
      : result?.failed
        ? { label: "Пересчитать", run: reload }
        : result && !q
          ? {
              label: "К параметрам",
              run: () => focusField(form.current?.querySelector<HTMLSelectElement>("select") ?? null),
            }
          : needsArt || choosingFile
            ? { label: wantsDesign && !choosingFile ? "Описать задачу" : "Выбрать макет", run: focusArt }
            : null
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
      <div className="stack form-options" ref={form}>
        <label>
          Продукция
          <select
            value={p.id}
            onChange={(e) => {
              const id = e.target.value
              update({
                ...initial(product(id), s.art),
                notes: s.notes,
                options: s.options.filter((k) => services.includes(k)),
              })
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
                  inputMode="numeric"
                  min={100}
                  max={10000}
                  aria-invalid={sizeInvalid(s[k])}
                  aria-describedby={sizeInvalid(s[k]) ? "size-hint" : undefined}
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
        {badSize && (
          <small className="order-warning" role="status" id="size-hint">
            Укажите целые размеры от 100 до 10 000 мм. Короткая сторона — до 3 200 мм.
          </small>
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
              inputMode="numeric"
              min={1}
              max={maxQty}
              aria-invalid={qtyInvalid}
              aria-describedby={qtyInvalid ? "qty-hint" : undefined}
              value={s.qty || ""}
              onChange={(e) => patch({ qty: Number(e.target.value) })}
            />
            <button
              aria-label="Увеличить тираж"
              disabled={s.qty >= maxQty}
              onClick={() => patch({ qty: s.qty + 1 })}
            >
              <Plus />
            </button>
          </div>
        </div>
        {qtyInvalid && (
          <small className="order-warning" role="status" id="qty-hint">
            Введите целое число от 1 до {maxQty.toLocaleString("ru-RU")}.
          </small>
        )}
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
              {s.eyelets > 0 && !badSize && (
                <small>
                  {grommets(s)} шт. на баннер, по {money(shop.rates.finishing.eyelet)}
                </small>
              )}
            </label>
          )}
        </fieldset>
        <fieldset>
          <legend>Макет для печати</legend>
          <label>
            Разработка макета
            <select
              ref={design}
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
                  : "Если готового файла нет, выберите сложность разработки и опишите задачу."}
          </small>
          {s.options.includes("back") && !wantsDesign && (
            <small className="mb-2">
              Для двусторонней печати нужен PDF из двух страниц. Сначала лицевая сторона, затем оборот.
            </small>
          )}
          {option("check")}
          {option("consult")}
        </fieldset>
        <label>
          {wantsDesign ? "Задание дизайнеру" : "Комментарий к заказу"}
          <textarea
            ref={brief}
            aria-describedby={wantsDesign && !file ? "brief-hint" : undefined}
            rows={2}
            maxLength={800}
            placeholder={
              wantsDesign ? "Укажите текст, цвета и пожелания к оформлению" : "Пожелания к печати и обработке"
            }
            value={s.notes}
            onChange={(e) => patch({ notes: e.target.value })}
          />
        </label>
        {wantsDesign && !file && (
          <small id="brief-hint" className="brief-hint">
            {hasBrief(s) ? "Можно оформить без файла." : "Без файла нужно не менее 10 символов."}{" "}
            {s.notes.trim().length} / 800
          </small>
        )}
      </div>
      <div className="stack summary">
        {file && (
          <>
            {!choosingFile && !badSize && (
              <Suspense fallback={<div className="loading">Готовим модель…</div>}>
                <Model key={file.id} file={file} spec={s} />
              </Suspense>
            )}
            <div className="file">
              <FileCheck2 />
              <span title={file.name}>{file.name}</span>
              <button className="link" onClick={() => setReplacing(choosingFile ? "" : file.id)}>
                {choosingFile ? "Отмена" : "Заменить"}
              </button>
            </div>
          </>
        )}
        {(!file || choosingFile) && (
          <div className="stack art-choice" ref={chooser}>
            {!file && (
              <div className="print-intro">
                <img className="sample" src={"/" + p.id + ".webp"} alt={p.name} />
                <small>{productIntro(p)}</small>
              </div>
            )}
            {wantsDesign && !choosingFile && (
              <p className="muted">Можно приложить образец или оставить только задание дизайнеру.</p>
            )}
            <FileChoice
              shop={shop}
              upload={upload}
              choose={(art) => {
                setReplacing("")
                patch({ art })
              }}
            />
            {choosingFile ? (
              <button
                className="link"
                onClick={() => {
                  setReplacing("")
                  patch({ art: "" })
                }}
              >
                Открепить файл
              </button>
            ) : (
              !wantsDesign && (
                <button className="link" onClick={() => focusField(design.current)}>
                  Нет макета? Выбрать разработку
                </button>
              )
            )}
          </div>
        )}
        <div className="cost stack">
          <button
            className="location link"
            onClick={city}
            aria-label={"Сменить город доставки, " + shop.city}
          >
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
                  Скидка {pct}%{q.artwork > 0 ? " без учёта макета" : ""}
                  <b>−{money(q.price - price)}</b>
                </div>
              )}
              <div className="between total" aria-live="polite" aria-atomic="true">
                Без доставки
                <strong>{money(price)}</strong>
              </div>
              <div className="print-detail muted">
                {s.qty > 1 && (
                  <span>
                    {s.qty.toLocaleString("ru-RU")} шт. · {(price * 100) % s.qty ? "≈ " : ""}
                    {money(Math.round((price * 100) / s.qty) / 100)} за шт.
                  </span>
                )}
                <span>
                  {shop.cart.length === (edit ? 1 : 0)
                    ? "Доставка " + money(q.local ? shop.rates.shipping.local : shop.rates.shipping.remote)
                    : "Доставка на весь заказ — в корзине"}
                </span>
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
                "Проверьте параметры печати."
              )}
            </div>
          )}
        </div>
        <div className="print-actions">
          <div className="print-mobile-price" aria-hidden="true">
            <small>{q ? "Без доставки" : "Стоимость"}</small>
            <strong>{q ? money(price) : !result && valid(s) ? "Считаем…" : "—"}</strong>
          </div>
          <button disabled={!q || needsArt || choosingFile} className="btn primary print-save" onClick={save}>
            <ShoppingCart />
            {edit ? "Сохранить изменения" : "В корзину"}
          </button>
          {nextStep && (
            <button className="btn primary print-next" onClick={nextStep.run}>
              {nextStep.label}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
