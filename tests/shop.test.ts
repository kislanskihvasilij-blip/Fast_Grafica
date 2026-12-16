import { test } from "node:test"
import assert from "node:assert/strict"
import { demo } from "../server/demo.ts"
import { initial, product, products, grommets, valid, quote, tier, totals } from "../lib/shop.ts"

const cards = initial(product("cards"))
test("Для всех изделий есть расчёт с исходными параметрами", () => {
  for (const p of products) {
    const s = initial(p)
    assert.equal(valid(s), true)
    assert.ok(quote(s, "Москва", demo)!.price > 0)
  }
})
test("Местные типографии конкурируют по сумме настройки и тиража", () => {
  assert.equal(quote(cards, "  МОСКВА ", demo)!.price, 540)
  assert.equal(quote(cards, "Москва", demo)!.name, "Демо-цех 1А")
  assert.equal(quote({ ...cards, qty: 200 }, "Москва", demo)!.name, "Демо-цех 1Б")
  assert.equal(quote(cards, "Краснодар", demo)!.city, "Краснодар")
  assert.equal(quote(cards, "Томск", demo)!.local, false)
  assert.equal(quote(cards, "Томск", { ...demo, vendors: demo.vendors.filter((v) => !v.ships) }), null)
})
test("Исключаем подрядчика, который не выполняет выбранную обработку", () => {
  const spec = initial(product("canvas"))
  spec.qty = 10
  assert.equal(quote(spec, "Москва", demo)!.name, "Демо-цех 1Б")
  spec.options = ["frame"]
  assert.equal(quote(spec, "Москва", demo)!.name, "Демо-цех 1А")
})
test("Шаг по сторонам баннера с учётом общих углов", () => {
  const s = { ...initial(product("banner")), eyelets: 50, w: 1010, h: 1200, qty: 2 }
  assert.equal(grommets(s), 12)
  assert.equal(quote(s, "Москва", demo)!.finishing, 360)
  assert.equal(valid({ ...s, eyelets: 13 }), false)
  assert.equal(valid({ ...s, w: 9000, h: 3300 }), false)
})
test("Защита цены от неподдерживаемых параметров", () => {
  assert.equal(valid({ ...cards, qty: -10 }), false)
  assert.equal(valid({ ...cards, qty: 1.9 }), false)
  assert.equal(valid({ ...cards, w: 2 }), false)
  assert.equal(valid({ ...cards, material: 3 }), false)
  assert.equal(valid({ ...cards, options: ["weed"] }), false)
  assert.equal(valid({ ...cards, options: ["laminate", "laminate"] }), false)
  assert.equal(valid({ ...initial(product("film")), options: ["weed"] }), false)
})
test("Скидка только на позиции, доставка один раз", () => {
  assert.deepEqual(
    [49999, 50000, 99999, 100000, 150000].map((t) => tier(t, demo)),
    [0, 5, 5, 7, 10],
  )
  const cart = [
    { id: "1", spec: cards },
    { id: "2", spec: cards },
  ]
  assert.equal(totals(cart, "Москва", demo, 50000).total, 1376)
  assert.equal(totals(cart, "Томск", demo, 0).total, 1670)
  assert.equal(totals([], "Москва", demo, 0).total, 0)
})
