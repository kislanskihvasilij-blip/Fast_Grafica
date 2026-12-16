import { test, expect } from "@playwright/test"
import { randomUUID } from "node:crypto"
import { initial, product, type Shop } from "../lib/shop"
import sharp from "sharp"
test("Проверка прав, содержимого файла, цены и однократного оформления на сервере", async ({ request }) => {
  const headers = { "X-Fast-Grafica": "1" }
  const post = (route: string, data: object) => request.post("/api/" + route, { headers, data })
  await request.get("/api/shop")
  const registered = await post("register", {
    name: "Тест",
    email: randomUUID() + "@example.org",
    password: "order-api-test",
  })
  expect(registered.ok()).toBe(true)
  expect(
    (
      await request.post("/api/files", {
        headers,
        multipart: { file: { name: "bad.pdf", mimeType: "application/pdf", buffer: Buffer.from("<html>") } },
      })
    ).status(),
  ).toBe(400)
  const file = await request.post("/api/files", {
    headers,
    multipart: {
      file: {
        name: "макет.jpg",
        mimeType: "image/jpeg",
        buffer: await sharp("public/cards.webp").jpeg().toBuffer(),
      },
    },
  })
  const { file: art } = await file.json()
  expect(art).toBeTruthy()
  const spec = initial(product("cards"), art)
  expect((await post("cart", { spec: { ...spec, art: randomUUID() } })).status()).toBe(400)
  expect((await post("cart", { spec: { ...spec, qty: 0 } })).status()).toBe(400)
  const shop: Shop = (await (await post("cart", { spec })).json()).shop
  expect((await post("remove-file", { id: art })).status()).toBe(400)
  const data = {
    ids: shop.cart.map((i) => i.id),
    recipient: "Тест",
    city: shop.city,
    phone: "89991234567",
    address: "Тестовая, 1",
    demo: true,
    total: shop.bill.total,
  }
  expect((await post("checkout", { ...data, total: 1 })).status()).toBe(400)
  expect((await post("checkout", { ...data, demo: false })).status()).toBe(400)
  const a = await Promise.all([post("checkout", data), post("checkout", data)])
  expect(a.map((x) => x.status()).sort()).toEqual([200, 400])
  const result: Shop = (await (await request.get("/api/shop")).json()).shop
  expect(result.turnover).toBe(1500)
  expect(result.rates).not.toHaveProperty("vendors")
  expect(result.rates).not.toHaveProperty("markupPercent")
  expect(result.orders).toHaveLength(1)
  expect(result.cart).toHaveLength(0)
  expect((await post("remove-file", { id: art })).status()).toBe(400)
})
