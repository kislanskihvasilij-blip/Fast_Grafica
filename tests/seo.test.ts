import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"
import { pageMetadata, productFromPath, productPath, siteUrl } from "../lib/seo.ts"
import { defaultCity, initial, products, quote } from "../lib/shop.ts"
import { renderPage } from "../scripts/seo.ts"
import { demo } from "../server/demo.ts"

const template = readFileSync(new URL("../index.html", import.meta.url), "utf8")
const settings = { rates: demo, live: false }
const home = renderPage(template, settings)

test("Из каталога можно перейти на любое изделие без JavaScript", () => {
  for (const p of products) {
    const path = productPath(p.id)
    const price = quote(initial(p), defaultCity, demo)!.price
    assert.ok(home.includes(`href="${path}" data-product="${p.id}" data-price="${price}"`))
    assert.equal(productFromPath(path), p)
    assert.equal(productFromPath(path.slice(0, -1)), p)
    assert.equal(productFromPath(path + "index.html"), p)
  }
  for (const path of ["/", "/catalog/", "/catalog/missing/", "/catalog/cards/v2/", "/api/cards"]) {
    assert.equal(productFromPath(path), undefined)
  }
})

test("Статические страницы и навигация используют одинаковые метаданные", () => {
  const titles = new Set()
  const descriptions = new Set()
  for (const p of [undefined, ...products]) {
    const html = renderPage(home, settings, p)
    const { title, description, canonical, jsonLd } = pageMetadata(p)
    assert.equal(canonical, siteUrl + (p ? productPath(p.id) : "/"))
    assert.equal(html.match(/<h1>/g)?.length, 1)
    assert.equal(html.match(/rel="canonical"/g)?.length, 1)
    assert.ok(html.includes(`<link rel="canonical" href="${canonical}"`))
    assert.ok(html.includes(`<title>${title}</title>`))
    assert.ok(html.includes(`<meta name="description" content="${description}"`))
    assert.ok(html.includes(`<meta property="og:url" content="${canonical}"`))
    assert.ok(html.includes(jsonLd))
    assert.equal(JSON.parse(jsonLd)["@graph"][0].url, canonical)
    assert.doesNotMatch(jsonLd, /"Offer"|"aggregateRating"/)
    assert.doesNotMatch(html, /Демо-цех|markupPercent|noindex/)
    if (p) {
      assert.ok(html.includes(`<h1>${p.name}</h1>`))
      for (const material of p.materials) assert.ok(html.includes(material))
    }
    titles.add(title)
    descriptions.add(description)
  }
  assert.equal(titles.size, products.length + 1)
  assert.equal(descriptions.size, products.length + 1)
})
