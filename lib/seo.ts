import { categories, products, type Product } from "./shop.ts"

export const siteUrl = "https://fastgrafica.vercel.app"

export function productPath(id: string) {
  return `/catalog/${id}/`
}

export function productFromPath(pathname: string) {
  const id = /^\/catalog\/([a-z0-9-]+)(?:\/(?:index\.html)?)?$/.exec(pathname)?.[1]
  return products.find((p) => p.id === id)
}

const copy: Record<string, [string, string]> = {
  cards: [
    "Печать визиток на картоне и бумаге",
    "Сравните стоимость визиток на картоне и дизайнерской бумаге. Выберите один из трёх форматов, добавьте ламинацию или печать на обороте.",
  ],
  stickers: [
    "Печать наклеек на плёнке с контурной резкой",
    "Рассчитайте цену наклеек на белой, прозрачной или голографической плёнке. Для стикеров сложной формы выберите контурную резку.",
  ],
  banner: [
    "Печать баннеров по размеру с люверсами",
    "Задайте ширину и высоту баннера в миллиметрах, выберите плотность материала и шаг люверсов. Сравните цену печати с проклейкой краёв и без неё.",
  ],
  booklet: [
    "Печать буклетов А4 и А3 с двумя сгибами",
    "Выберите размер буклета в развороте и плотность бумаги. Рассчитайте стоимость тиража с двумя сгибами, ламинацией и печатью на обороте.",
  ],
  film: [
    "Печать на самоклеящейся плёнке по размеру",
    "Укажите размер изображения для печати на матовой, глянцевой или прозрачной плёнке. В расчёт можно включить резку по контуру и монтажную плёнку.",
  ],
  canvas: [
    "Печать фото на холсте с натяжкой на подрамник",
    "Сравните стоимость печати фото на хлопковом, льняном и синтетическом холсте. Укажите размер картины и при желании добавьте натяжку на подрамник.",
  ],
  flyer: [
    "Печать листовок и флаеров — расчёт тиража",
    "Рассчитайте цену печати листовок А5, А4 или флаеров 100 × 210 мм. Сравните варианты бумаги, добавьте ламинацию или печать на обороте.",
  ],
  calendar: [
    "Печать настольных календарей на картоне",
    "Выберите формат настольного календаря и картон плотностью 250 или 300 г/м². Сравните стоимость тиража с ламинацией и без неё.",
  ],
  poster: [
    "Печать постеров, плакатов и афиш по размеру",
    "Введите размер постера или афиши и сравните цену печати на постерной бумаге, фотобумаге и сатине. В расчёт можно добавить резку и ламинацию.",
  ],
}

export function productIntro(p: Product) {
  return copy[p.id]?.[1] ?? `${p.name}. Рассчитайте стоимость печати с учётом материала, размера и тиража.`
}

// Keep the initial HTML and client navigation in sync. Demo prices are examples, not commercial offers.
export function pageMetadata(p?: Product) {
  const home = siteUrl + "/"
  const canonical = p ? siteUrl + productPath(p.id) : home
  const heading = p ? (copy[p.id]?.[0] ?? p.name) : "Онлайн-типография — расчёт стоимости печати"
  const title = heading + " | FastGrafica"
  const description = p
    ? productIntro(p)
    : "Рассчитайте стоимость печати визиток, наклеек, баннеров и другой продукции с доставкой. Выберите тираж, материал и обработку в демоверсии FastGrafica."
  const image = siteUrl + "/" + (p?.id ?? "print") + ".webp"
  const social = {
    "og:title": title,
    "og:description": description,
    "og:url": canonical,
    "og:image": image,
    "og:image:alt": p?.name ?? "Образцы печатной продукции FastGrafica",
  }
  const graph = p
    ? [
        {
          "@type": "Service",
          name: heading,
          url: canonical,
          description,
          image,
          category: categories[p.groups[0]],
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "FastGrafica", item: home },
            { "@type": "ListItem", position: 2, name: p.name, item: canonical },
          ],
        },
      ]
    : [
        { "@type": "WebSite", name: "FastGrafica", url: home, inLanguage: "ru", description },
        {
          "@type": "ItemList",
          name: "Каталог продукции",
          itemListElement: products.map((item, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: item.name,
            url: siteUrl + productPath(item.id),
          })),
        },
      ]
  const jsonLd = JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replaceAll(
    "<",
    "\\u003c",
  )
  return { title, description, canonical, social, jsonLd }
}

export function updateSeo(p?: Product) {
  const page = pageMetadata(p)
  document.title = page.title
  document.querySelector('meta[name="description"]')?.setAttribute("content", page.description)
  document.querySelector('link[rel="canonical"]')?.setAttribute("href", page.canonical)
  for (const [property, value] of Object.entries(page.social)) {
    document.querySelector(`meta[property="${property}"]`)?.setAttribute("content", value)
  }
  const schema = document.getElementById("page-schema")
  if (schema) schema.textContent = page.jsonLd
}
