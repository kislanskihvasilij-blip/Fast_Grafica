import { test, expect } from "@playwright/test"
import { randomUUID } from "node:crypto"
import { products } from "../lib/shop"
import { productPath, siteUrl } from "../lib/seo"

test("Все товарные URL доступны без JavaScript и возвращают свои данные", async ({ request }) => {
  const page = await request.get("/")
  const html = await page.text()
  expect(html).toContain('href="/catalog/cards/"')
  expect(html).toMatch(/href="\/assets\/manrope-cyrillic[^"]+\.woff2"/)
  expect(html).not.toContain("node_modules")
  const map = await (await request.get("/sitemap.xml")).text()
  expect(map.match(/<loc>/g)).toHaveLength(products.length + 1)
  for (const p of products) {
    const path = productPath(p.id)
    const page = await request.get(path)
    expect(page.status()).toBe(200)
    const body = await page.text()
    expect(body).toContain("<h1>" + p.name + "</h1>")
    expect(body).toContain('rel="canonical" href="' + siteUrl + path + '"')
    expect(map).toContain("<loc>" + siteUrl + path + "</loc>")
  }
  expect((await request.get("/catalog/unknown/")).status()).toBe(404)
})

test("Быстрый просмотр без лишнего запроса цены, ссылки и навигация", async ({ page }) => {
  const requests: string[] = []
  page.on("request", (r) => requests.push(new URL(r.url()).pathname))
  await page.goto("/")
  await page.getByLabel("Поиск по каталогу").waitFor()
  await page.setViewportSize({ width: 1440, height: 1024 })
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: "test-results/home-desktop.png", animations: "disabled" })
  await page.getByLabel("Поиск по каталогу").fill("наклейки")
  const sticker = page.locator("a.product").first()
  await expect(sticker).toHaveAttribute("href", "/catalog/stickers/")
  await sticker.click()
  await expect(page.getByRole("dialog").locator(".total")).toBeVisible()
  await expect(page).toHaveURL(/\/catalog\/stickers\/$/)
  await expect(page).toHaveTitle(/Печать наклеек/)
  await expect(page.locator("h1")).toHaveCount(1)
  await expect(page.getByRole("dialog").locator("h1")).toContainText("Наклейки")
  const dialog = page.getByRole("dialog")
  for (const width of [320, 360, 390, 720, 768, 900, 1024, 1340]) {
    await page.setViewportSize({ width, height: 760 })
    await expect
      .poll(() => dialog.evaluate((el) => el.scrollWidth - el.clientWidth), {
        message: "Overflow at " + width,
      })
      .toBeLessThanOrEqual(1)
    if (width <= 720) await expect(dialog.locator(".print-mobile-price")).toBeInViewport()
  }
  expect(requests.filter((p) => p.startsWith("/api/"))).toEqual(["/api/shop"])
  expect((await page.context().cookies()).some((c) => c.name === "fg")).toBe(false)
  await page.goBack()
  await expect(page.getByRole("dialog")).toHaveCount(0)
  await expect(page.getByLabel("Поиск по каталогу")).toHaveValue("наклейки")
  await page.goForward()
  await expect(page.getByRole("dialog")).toContainText("Наклейки")
  await page.getByLabel("Продукция").selectOption("banner")
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", siteUrl + "/catalog/banner/")
  await page.reload()
  await expect(page.getByLabel("Продукция")).toHaveValue("banner")
  await page.getByRole("button", { name: "Закрыть" }).click()
  await expect(page).toHaveURL("/")
  await expect(page).toHaveTitle(/Онлайн-типография/)
})

test("Оформление на телефоне без регистрации, смена города и сохранение заказа в новом ЛК", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 })
  const steps: string[] = []
  await page.exposeFunction("recordStep", (name: string) => steps.push(name))
  await page.addInitScript(() =>
    window.addEventListener("fastgrafica:step", (e) => {
      const detail = (e as CustomEvent).detail
      if (detail.demo) (window as any).recordStep(detail.step)
    }),
  )
  const dialog = page.getByRole("dialog")
  const press = (name: string) => dialog.getByRole("button", { name, exact: true }).click()
  await page.goto("/catalog/cards/")
  await expect(dialog.locator(".total")).toContainText("1 500")
  await expect(dialog.locator(".print-mobile-price")).toBeInViewport()
  await page.screenshot({ path: "test-results/calc-phone.png", animations: "disabled" })
  const upload = page.waitForEvent("filechooser")
  await press("Выбрать макет")
  await (await upload).setFiles([])
  await dialog.evaluate((el) => el.scrollTo(0, 0))
  await dialog.getByLabel("Разработка макета").selectOption("design")
  await press("Описать задачу")
  await expect(dialog.getByLabel("Задание дизайнеру")).toBeFocused()
  await dialog.getByLabel("Задание дизайнеру").fill("Светлая тестовая визитка")
  await expect(dialog.locator(".total")).toContainText("2 000")
  await press("В корзину")
  await press("Оформить заказ")
  await press("Заполнить пример")
  await page.screenshot({ path: "test-results/checkout-phone.png", animations: "disabled" })
  await press("Вернуться в корзину")
  await press("Оформить заказ")
  await expect(dialog.getByLabel("Получатель")).toHaveValue("Тестовый покупатель")
  await dialog.getByLabel(/Сменить город доставки/).click()
  await dialog.getByLabel("Город доставки").fill("Томск")
  await press("Выбрать город")
  await expect(dialog.getByLabel("Телефон")).toHaveValue("+7 000 000-00-00")
  await expect(dialog).toContainText("Проверьте адрес")
  await press("Оформить тестовый заказ")
  await expect(dialog).toContainText("Тестовый заказ №")
  await press("Создать личный кабинет")
  const email = randomUUID() + "@example.org"
  await dialog.getByLabel("Электронная почта").fill(email)
  await press("Уже есть аккаунт? Войти")
  await expect(dialog.getByLabel("Электронная почта")).toHaveValue(email)
  await press("Создать аккаунт")
  await dialog.getByLabel("Имя").fill("Покупатель")
  await dialog.getByLabel("Пароль").fill("print-test-pw")
  await press("Зарегистрироваться")
  await expect(dialog).toContainText("Тестовый заказ")
  await expect(dialog).toContainText("Томск")
  await press("Просмотры")
  await expect(dialog).toContainText("Визитки")
  await expect
    .poll(() => steps)
    .toEqual(["view_item", "add_to_cart", "begin_checkout", "begin_checkout", "order_created", "sign_up"])
})
