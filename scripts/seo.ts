import { mkdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { pageMetadata, productIntro, productPath, siteUrl } from "../lib/seo.ts"
import {
  defaultCity,
  describe,
  extras,
  initial,
  money,
  products,
  quote,
  type Product,
  type Rates,
} from "../lib/shop.ts"

type Settings = { rates: Rates; live: boolean }

function escapeHtml(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
}

function metadata(p?: Product) {
  const { title, description, canonical, social, jsonLd } = pageMetadata(p)
  const tags = Object.entries(social)
    .map(([key, value]) => `<meta property="${key}" content="${escapeHtml(value)}" />`)
    .join("\n    ")
  return `<title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    <link rel="canonical" href="${canonical}" />
    ${tags}
    <script id="page-schema" type="application/ld+json">${jsonLd}</script>
    <link rel="preload" as="image" href="/${p?.id ?? "print"}.webp" fetchpriority="high" />`
}

function productLink(p: Product, rates: Rates) {
  const price = quote(initial(p), defaultCity, rates)?.price
  const [w, h] = p.sizes[0]
  const unit = p.wide ? `${w / 10} × ${h / 10} см` : `${p.qty} шт.`
  const amount = price == null ? "Недоступно" : `${money(price)} <small> / ${unit}</small>`
  const attribute = price == null ? "" : ` data-price="${price}"`
  return `<a class="product" href="${productPath(p.id)}" data-product="${p.id}"${attribute}>
    <div class="between"><h3>${escapeHtml(p.name)}</h3><span aria-hidden="true">↗</span></div>
    <div class="price">${amount}</div>
    <img src="/${p.id}.webp" alt="" width="512" height="342" loading="lazy" />
  </a>`
}

function homePage({ rates, live }: Settings) {
  return `<section class="hero">
    <img src="/print.webp" width="1536" height="1024" alt="Журнал Forma, образцы цвета, визитки и стикеры" fetchpriority="high" />
    <div class="hero-copy">
      <h1>Печать онлайн<br /><span>по всей России</span></h1>
      <p>Рассчитайте стоимость печати и доставки. Загрузите готовый макет или закажите дизайн от ${money(rates.services.design)}.</p>
      <div class="actions">
        <a class="btn primary" href="#catalog">Выбрать продукцию</a>
        <a class="btn secondary" href="#artwork">Подготовить макет</a>
      </div>
    </div>
  </section>
  <section id="catalog">
    <div class="catalog-title">
      <h2>Каталог продукции</h2>
      <p class="search">Примеры цен · ${escapeHtml(defaultCity)}</p>
    </div>
    <div class="filters"><p class="note">${live ? "В стоимость печати не входит доставка." : "Демоверсия. Оплата и печать отключены."}</p></div>
    <div class="shelf">${products.map((p) => productLink(p, rates)).join("\n")}</div>
  </section>`
}

function productPage(p: Product, { rates, live }: Settings) {
  const spec = initial(p)
  const price = quote(spec, defaultCity, rates)?.price
  const sizes = p.wide
    ? "От 100 до 10 000 мм по каждой стороне. Короткая сторона до 3 200 мм."
    : p.sizes.map(([w, h]) => `${w} × ${h} мм`).join(", ")
  const options = p.options.map((key) => extras[key])
  if (p.id === "banner") options.push("Люверсы")
  return `<section class="hero">
    <img src="/${p.id}.webp" width="512" height="342" alt="${escapeHtml(p.name)}" fetchpriority="high" />
    <div class="hero-copy">
      <h1>${escapeHtml(p.name)}</h1>
      <p>${escapeHtml(productIntro(p))}</p>
      <div class="actions">
        <a class="btn primary" href="#details">Параметры и цена</a>
        <a class="btn secondary" href="/#catalog">Весь каталог</a>
      </div>
    </div>
  </section>
  <section class="stack mt-10" id="details">
    <h2>Пример расчёта</h2>
    <p>${escapeHtml(defaultCity)} · ${escapeHtml(describe(spec))}</p>
    <p class="note">${price == null ? "Печать недоступна." : money(price) + " без доставки."}${live ? "" : " Демоверсия. Оплата и печать отключены."}</p>
    <h2>Параметры печати</h2>
    <p><b>${p.id === "booklet" ? "Размер в развороте" : "Размер"}</b> · ${sizes}</p>
    <p><b>Материалы</b> · ${escapeHtml(p.materials.join(", "))}</p>
    <p><b>Обработка</b> · ${escapeHtml(options.join(", "))}</p>
  </section>`
}

function body(settings: Settings, p?: Product) {
  return `<div id="root">
    <header class="wrap">
      <a class="logo" href="/"><img src="/mark.svg" width="40" height="36" alt="" />Fast<span>Grafica</span></a>
      <a class="user-actions link" href="/#catalog">Каталог</a>
    </header>
    <main class="wrap">
      ${p ? productPage(p, settings) : homePage(settings)}
      <section id="artwork" class="stack mt-10">
        <h2>Требования к макету</h2>
        <p>Подготовьте один PDF, JPG или PNG до 30 МБ на каждое изделие. Для двусторонней печати нужен PDF из двух страниц. Первой разместите лицевую сторону.</p>
        <p>Для полиграфии добавьте по 2 мм под обрез с каждой стороны. Разместите текст и логотипы минимум в 3 мм от линии реза.</p>
        <noscript><p class="note">Включите JavaScript, чтобы изменить тираж, загрузить макет и рассчитать доставку.</p></noscript>
      </section>
    </main>
    <footer class="wrap"><a class="link" href="/#catalog">Вернуться к каталогу</a></footer>
  </div>`
}

// Keep Vite's hashed assets, preload hints and any other head tags untouched.
export function renderPage(template: string, settings: Settings, p?: Product) {
  for (const [name, html] of Object.entries({ seo: metadata(p), content: body(settings, p) })) {
    const start = `<!-- ${name}:start -->`
    const end = `<!-- ${name}:end -->`
    const from = template.indexOf(start)
    const to = template.indexOf(end)
    if (from < 0 || to < from) throw Error(`Отсутствуют метки ${name} в index.html`)
    template = template.slice(0, from + start.length) + "\n    " + html + "\n    " + template.slice(to)
  }
  return template
}

export async function generatePages(out: string, settings: Settings) {
  const template = await readFile(join(out, "index.html"), "utf8")
  const paths = ["/"]
  for (const p of products) {
    const path = productPath(p.id)
    if (!/^[a-z0-9-]+$/.test(p.id) || paths.includes(path)) throw Error(`Некорректный адрес ${path}`)
    paths.push(path)
    const dir = join(out, path)
    await mkdir(dir, { recursive: true })
    await writeFile(join(dir, "index.html"), renderPage(template, settings, p))
  }
  await writeFile(join(out, "index.html"), renderPage(template, settings))
  const urls = paths.map((path) => `  <url><loc>${siteUrl}${path}</loc></url>`).join("\n")
  await writeFile(
    join(out, "sitemap.xml"),
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`,
  )
}

if (import.meta.main) {
  const settings = process.env.RATES_FILE
    ? await import("../server/config.ts")
    : { rates: (await import("../server/demo.ts")).demo, live: false }
  await generatePages("dist", settings)
}
