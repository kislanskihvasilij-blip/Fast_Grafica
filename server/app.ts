import express, { type Request, type Response, type NextFunction } from "express"
import multer from "multer"
import { parseCookie, stringifySetCookie } from "cookie"
import { randomUUID as uid, scrypt, randomBytes, createHash, timingSafeEqual } from "node:crypto"
import { promisify } from "node:util"
import { z } from "zod"
import { BlobPreconditionFailedError, get, del, head } from "@vercel/blob"
import { generateClientTokenFromReadWriteToken } from "@vercel/blob/client"
import { Readable } from "node:stream"
import { rates, live, cloud } from "./config.ts"
import { all, one, run, orders, atomic, cleanup, withDatabase, persist } from "./db.ts"
import { pay } from "./payment.ts"
import {
  defaultCity,
  hasBrief,
  initial,
  quote,
  valid,
  products,
  totals,
  extras,
  type Item,
  type Shop,
  type Order,
  type Spec,
} from "../lib/shop.ts"

const app = express()
const dev = process.argv.includes("--dev")
if (dev && live) throw Error("Для приёма платежей используйте собранный сайт")
app.disable("x-powered-by")
if (process.env.TRUST_LOCAL_PROXY === "1") app.set("trust proxy", "loopback")
app.use(express.json({ limit: "32kb" }))
app.use((_req, res, next) => {
  res
    .set("X-Content-Type-Options", "nosniff")
    .set("X-Frame-Options", "DENY")
    .set("Referrer-Policy", "same-origin")
  next()
})
const api = express.Router()
app.use("/api", api)
class InputError extends Error {}
function check(value: unknown, message: string): asserts value {
  if (!value) throw new InputError(message)
}
const hash = (token: string) => createHash("sha256").update(token).digest("hex")
const password = async (s: string, salt: string) => (await promisify(scrypt)(s, salt, 64)) as Buffer
const uuid = z.uuid()
const city = z
  .string()
  .trim()
  .min(2)
  .max(85)
  .regex(/^[\p{L}\d .,'()\-]+$/u)
const name = z.string().trim().min(2).max(90)
const spec = z
  .object({
    product: z.string(),
    qty: z.number().int(),
    w: z.number().int(),
    h: z.number().int(),
    material: z.number().int(),
    options: z.array(z.enum(Object.keys(extras) as [keyof typeof extras])).max(15),
    eyelets: z.number().int(),
    notes: z.string().max(800),
    art: uuid.or(z.literal("")),
  })
  .refine(valid)
const login = z.object({ email: z.email().max(200).toLowerCase(), password: z.string().min(8).max(128) })
const destination = z.object({
  recipient: name,
  phone: z
    .string()
    .trim()
    .regex(/^(\+7|7|8)\d{10}$/),
  address: z.string().trim().min(6).max(300),
  total: z.number().int(),
  city,
  ids: z.array(uuid),
  demo: z.boolean(),
})
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 30 * 1024 * 1024, files: 1, fields: 1 },
})
const attempts = new Map<string, number>()
let windowStart = Date.now()
if (!cloud) {
  cleanup()
  setInterval(cleanup, 3600000).unref()
}
function session(res: Response, id: string) {
  const token = randomBytes(32).toString("base64url"),
    age = 30 * 86400
  run("DELETE FROM sessions WHERE hash=?", res.locals.hash)
  run("INSERT INTO sessions VALUES(?,?,?)", hash(token), id, Date.now() + age * 1000)
  res.locals.id = id
  res.locals.hash = hash(token)
  res.set(
    "Set-Cookie",
    stringifySetCookie({
      name: "fg",
      value: token,
      maxAge: age,
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      secure: live || cloud,
    }),
  )
}
function guest(res: Response) {
  const id = uid()
  run("INSERT INTO users(id,created,city) VALUES(?,?,?)", id, Date.now(), defaultCity)
  session(res, id)
}
api.use((req, res, next) => {
  res.set("Cache-Control", "private, no-store")
  if (req.method !== "GET") check(req.get("X-Fast-Grafica") === "1", "Обновите страницу")
  if (Date.now() - windowStart > 60000) {
    windowStart = Date.now()
    attempts.clear()
  }
  if (
    ["/register", "/login", "/files", "/upload-token", "/uploaded", "/pay", "/checkout"].includes(req.path)
  ) {
    const key = cloud
      ? (req.get("x-real-ip") || req.ip) + req.path
      : (process.env.TRUST_LOCAL_PROXY === "1" ? req.ip : req.socket.remoteAddress) + req.path
    const count = (attempts.get(key) ?? 0) + 1
    attempts.set(key, count)
    check(count <= 20, "Слишком много попыток. Подождите минуту.")
  }
  next()
})
// The standard catalogue and estimates contain no customer data. A first
// visit should neither load the private database nor allocate a guest row.
function catalogFor(city: string) {
  return Object.fromEntries(products.map((p) => [p.id, quote(initial(p), city, rates)]))
}
const publicShop: Shop = {
  user: null,
  city: defaultCity,
  views: [],
  files: [],
  cart: [],
  orders: [],
  turnover: 0,
  bill: totals([], defaultCity, rates, 0),
  catalog: catalogFor(defaultCity),
  rates: {
    services: rates.services,
    shipping: rates.shipping,
    levels: rates.levels,
    finishing: { eyelet: rates.finishing.eyelet },
  },
  cloud,
  demo: !live,
}
api.get("/shop", (req, res, next) => {
  if (parseCookie(req.headers.cookie || "").fg) return next()
  res.json({ shop: publicShop })
})
api.post("/quote", (req, res) => {
  // Checkout always recalculates the total using the stored delivery city.
  res.json({ quote: quote(spec.parse(req.body.spec), city.parse(req.body.city), rates) })
})
api.use(withDatabase)
api.use((req, res, next) => {
  const cookie = parseCookie(req.headers.cookie || "").fg
  res.locals.hash = hash(cookie || "")
  if (!cookie && req.method === "GET" && req.path.startsWith("/files/")) return res.status(404).end()
  if (
    !cookie &&
    req.method === "POST" &&
    ["/city", "/register", "/login", "/cart", "/files", "/upload-token"].includes(req.path)
  ) {
    guest(res)
    return next()
  }
  const row = one<{ owner: string }>(
    "SELECT owner FROM sessions WHERE hash=? AND expires>?",
    res.locals.hash,
    Date.now(),
  )
  if (row) res.locals.id = row.owner
  else if (req.path === "/shop" && req.method === "GET") guest(res)
  else return res.status(401).json({ error: "Сеанс истёк. Обновите страницу." })
  next()
})
function snapshot(id: string): Shop {
  const { name, email, city } = one<{ name: string; email: string; city: string }>(
    "SELECT name,email,city FROM users WHERE id=?",
    id,
  )!
  const now = new Date(Date.now() + 10800000)
  const start = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1) - 10800000
  const turnover = one<{ amount: number }>(
    "SELECT COALESCE(SUM(json_extract(detail,'$.total')-json_extract(detail,'$.delivery')),0) AS amount FROM orders WHERE owner=? AND paid>=?",
    id,
    start,
  )!.amount
  const cart: Item[] = all<{ id: string; spec: string }>(
    "SELECT id,spec FROM cart WHERE owner=? ORDER BY rowid",
    id,
  ).map((it) => ({ id: it.id, spec: JSON.parse(it.spec) }))
  return {
    user: email ? { name, email } : null,
    city,
    views: all("SELECT product,created FROM views WHERE owner=? ORDER BY created DESC LIMIT 100", id),
    files: all("SELECT id,name,mime,created,size FROM art WHERE owner=? ORDER BY created DESC", id),
    cart,
    orders: orders(id),
    turnover,
    bill: totals(cart, city, rates, turnover),
    catalog: city === defaultCity ? publicShop.catalog : catalogFor(city),
    rates: publicShop.rates,
    cloud,
    demo: !live,
  }
}
async function send(res: Response, more = {}) {
  const shop = snapshot(res.locals.id)
  await persist()
  return res.json({ shop, ...more })
}
api.get("/shop", (_req, res) => send(res))
// Only product selections are queued before sign-in. Never trust a client
// supplied timestamp, price, file or customer identifier as history.
const guestHistory = z.array(z.string().max(40)).max(100).default([])
function importViews(owner: string, value: unknown) {
  const ids = guestHistory.parse(value)
  const now = Date.now()
  ids.forEach((id, i) => {
    if (products.some((p) => p.id === id)) run("INSERT INTO views VALUES(?,?,?)", owner, id, now - i)
  })
}
api.post("/register", async (req, res) => {
  const input = login.extend({ name }).parse(req.body)
  const salt = randomBytes(16).toString("hex")
  const pass = salt + ":" + (await password(input.password, salt)).toString("hex")
  check(
    !one("SELECT id FROM users WHERE email=?", input.email),
    "Этот адрес уже зарегистрирован. Войдите в кабинет.",
  )
  const id = res.locals.id
  atomic(() => {
    check(
      run(
        "UPDATE users SET email=?,pass=?,name=? WHERE id=? AND email IS NULL",
        input.email,
        pass,
        input.name,
        id,
      ).changes,
      "Выйдите из текущего аккаунта",
    )
    importViews(id, req.body.recent)
    session(res, id)
  })
  return send(res)
})
api.post("/login", async (req, res) => {
  const input = login.parse(req.body)
  const user = one<{ id: string; pass: string }>("SELECT id,pass FROM users WHERE email=?", input.email)
  const [salt, p] = user?.pass.split(":") ?? ["unknown", ""]
  const derived = await password(input.password, salt)
  check(user && timingSafeEqual(derived, Buffer.from(p, "hex")), "Проверьте почту и пароль")
  const old = res.locals.id
  atomic(() => {
    check(one("SELECT id FROM users WHERE id=? AND email IS NULL", old), "Выйдите из текущего аккаунта")
    importViews(user.id, req.body.recent)
    for (const t of ["views", "cart", "art", "orders"])
      run("UPDATE " + t + " SET owner=? WHERE owner=?", user.id, old)
    if (req.body.keepCity === true)
      run("UPDATE users SET city=(SELECT city FROM users WHERE id=?) WHERE id=?", old, user.id)
    run("DELETE FROM users WHERE id=?", old)
    session(res, user.id)
  })
  return send(res)
})
api.post("/logout", (_, res) => {
  guest(res)
  return send(res)
})
api.post("/city", (req, res) => {
  run("UPDATE users SET city=? WHERE id=?", city.parse(req.body.city), res.locals.id)
  return send(res)
})
api.post("/view", async (req, res) => {
  check(
    products.some((p) => p.id === req.body.product),
    "Неизвестный товар",
  )
  run("INSERT INTO views VALUES(?,?,?)", res.locals.id, req.body.product, Date.now())
  await persist()
  res.json({ ok: true })
})
function mimeFor(b: Buffer) {
  return b.subarray(0, 5).toString() === "%PDF-"
    ? "application/pdf"
    : b.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"
      ? "image/png"
      : b.subarray(0, 3).toString("hex") === "ffd8ff"
        ? "image/jpeg"
        : ""
}
function checkSpace(owner: string, bytes: number) {
  const size = one<{ n: number }>("SELECT COALESCE(SUM(size),0) n FROM art WHERE owner=?", owner)!.n
  check(size + bytes <= 500 * 1024 * 1024, "Недостаточно места. Удалите ненужные макеты.")
}
const objectPath = (owner: string, id: string) => "fastgrafica/files/" + owner + "/" + id
api.post("/upload-token", async (req, res) => {
  check(cloud, "Загрузите файл через форму")
  const size = z
    .number()
    .int()
    .min(1)
    .max(30 * 1024 * 1024)
    .parse(req.body.size)
  checkSpace(res.locals.id, size)
  const id = uid()
  const pathname = objectPath(res.locals.id, id)
  const token = await generateClientTokenFromReadWriteToken({
    pathname,
    maximumSizeInBytes: size,
    allowedContentTypes: ["image/jpeg", "image/png", "application/pdf"],
    validUntil: Date.now() + 10 * 60000,
    allowOverwrite: false,
    addRandomSuffix: false,
  })
  await persist()
  res.json({ id, pathname, token })
})
api.post("/uploaded", async (req, res) => {
  check(cloud, "Файлы хранятся локально")
  const id = uuid.parse(req.body.id)
  const filename = z
    .string()
    .trim()
    .min(1)
    .max(255)
    .parse(req.body.name)
    .replace(/[\x00-\x1f\\/]/g, "_")
  const path = objectPath(res.locals.id, id)
  if (one("SELECT id FROM art WHERE id=? AND owner=?", id, res.locals.id)) return send(res, { file: id })
  const item = await get(path, { access: "private", useCache: false })
  check(item?.stream, "Макет не загружен")
  const size = (await head(path)).size
  const reader = item.stream.getReader()
  const prefix = Buffer.alloc(8)
  let length = 0
  while (length < prefix.length) {
    const chunk = await reader.read()
    if (chunk.done) break
    length += Buffer.from(chunk.value).copy(prefix, length)
  }
  await reader.cancel()
  const mime = mimeFor(prefix.subarray(0, length))
  if (!mime || size > 30 * 1024 * 1024) {
    await del(path)
    throw new InputError("Поддерживаются PDF, PNG и JPEG до 30 МБ")
  }
  checkSpace(res.locals.id, size)
  run(
    "INSERT INTO art VALUES(?,?,?,?,?,?,?)",
    id,
    res.locals.id,
    filename,
    mime,
    size,
    Date.now(),
    Buffer.from(path),
  )
  return send(res, { file: id })
})
api.post("/files", upload.single("file"), (req, res) => {
  check(!cloud, "Обновите страницу для загрузки файла")
  const f = req.file
  check(f, "Выберите файл")
  const b = f.buffer
  const mime = mimeFor(b)
  check(mime, "Поддерживаются только PDF, PNG и JPEG")
  checkSpace(res.locals.id, f.size)
  const id = uid()
  const filename = Buffer.from(f.originalname, "latin1")
    .toString("utf8")
    .replace(/[\x00-\x1f\\/]/g, "_")
    .slice(-180)
  run("INSERT INTO art VALUES(?,?,?,?,?,?,?)", id, res.locals.id, filename, mime, f.size, Date.now(), b)
  return send(res, { file: id })
})
api.get("/files/:id", async (req, res) => {
  const f = one<{ bytes: Uint8Array; mime: string }>(
    "SELECT bytes,mime FROM art WHERE id=? AND owner=?",
    uuid.parse(req.params.id),
    res.locals.id,
  )
  if (!f) return res.status(404).end()
  res.set("Content-Security-Policy", "sandbox").set("Content-Disposition", "attachment").type(f.mime)
  if (cloud) {
    const file = await get(Buffer.from(f.bytes).toString(), { access: "private", useCache: false })
    if (!file?.stream) return res.status(404).end()
    return Readable.fromWeb(file.stream as import("node:stream/web").ReadableStream<Uint8Array>).pipe(res)
  }
  res.send(Buffer.from(f.bytes))
})
api.post("/remove-file", async (req, res) => {
  const id = uuid.parse(req.body.id)
  const shop = snapshot(res.locals.id)
  check(
    !shop.cart.some((i) => i.spec.art === id) &&
      !shop.orders.some((o) => o.rows.some((i) => i.spec.art === id)),
    "Макет используется в корзине или в истории заказов.",
  )
  const record =
    cloud && one<{ bytes: Uint8Array }>("SELECT bytes FROM art WHERE id=? AND owner=?", id, res.locals.id)
  run("DELETE FROM art WHERE id=? AND owner=?", id, res.locals.id)
  await send(res)
  if (record)
    await del(Buffer.from(record.bytes).toString()).catch(() => console.warn("Orphaned artwork", id))
})
api.post("/cart", (req, res) => {
  const s: Spec = spec.parse(req.body.spec),
    owner = res.locals.id
  if (s.art) check(one("SELECT 1 FROM art WHERE id=? AND owner=?", s.art, owner), "Загрузите макет")
  else check(hasBrief(s), "Выберите разработку макета и опишите задачу минимум в 10 символах")
  if (req.body.id) {
    check(
      run(
        "UPDATE cart SET id=?,spec=? WHERE id=? AND owner=?",
        uid(),
        JSON.stringify(s),
        uuid.parse(req.body.id),
        owner,
      ).changes,
      "Позиция уже удалена",
    )
  } else {
    check(snapshot(owner).cart.length < 40, "В корзине уже 40 позиций")
    run("INSERT INTO cart VALUES(?,?,?)", uid(), owner, JSON.stringify(s))
  }
  return send(res)
})
api.post("/remove", (req, res) => {
  run("DELETE FROM cart WHERE id=? AND owner=?", uuid.parse(req.body.id), res.locals.id)
  return send(res)
})
api.post("/checkout", (req, res) => {
  const d = destination.parse(req.body)
  const owner = res.locals.id
  const id = uid()
  atomic(() => {
    const shop = snapshot(owner)
    check(!live || shop.user, "Войдите в кабинет")
    const bill = shop.bill
    check(bill.rows.length && bill.rows.every((row) => row.quote), "Не все товары доступны для заказа")
    check(
      bill.total === d.total &&
        shop.city === d.city &&
        d.demo === !live &&
        d.ids.join() === shop.cart.map((i) => i.id).join(),
      "Корзина изменилась. Обновите страницу и проверьте сумму.",
    )
    const o: Order = {
      ...bill,
      recipient: d.recipient,
      phone: d.phone,
      address: d.address,
      id,
      created: Date.now(),
      city: shop.city,
      demo: !live,
      status: live ? "Ожидает оплаты" : "Тестовый заказ",
    }
    run(
      "INSERT INTO orders(id,owner,created,detail,status,paid) VALUES(?,?,?,?,?,?)",
      id,
      owner,
      o.created,
      JSON.stringify(o),
      o.status,
      live ? null : o.created,
    )
    run("DELETE FROM cart WHERE owner=?", owner)
  })
  return send(res, { order: id })
})
api.post("/pay", async (req, res) => {
  try {
    const redirect = await pay(uuid.parse(req.body.id), res.locals.id)
    return send(res, { redirect })
  } catch {
    throw new InputError("Не удалось проверить платёж. Заказ сохранён в кабинете. Попробуйте позже.")
  }
})
if (live) {
  let running = false
  setInterval(async () => {
    if (running) return
    running = true
    try {
      for (const o of all<{ id: string; owner: string }>(
        "SELECT id,owner FROM orders WHERE payment IS NOT NULL AND paid IS NULL AND status='Ожидает оплаты'",
      )) {
        await pay(o.id, o.owner).catch(() => console.warn("Ошибка сверки", o.id))
      }
    } finally {
      running = false
    }
  }, 60000).unref()
}
api.use((_, res) => res.status(404).end())
app.use((e: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (!res.headersSent) res.removeHeader("Set-Cookie")
  if (
    e instanceof BlobPreconditionFailedError ||
    (e instanceof Error && e.message.includes("already exists"))
  ) {
    return res.status(409).json({ error: "Данные изменились. Повторите действие." })
  }
  if (e instanceof InputError) return res.status(400).json({ error: e.message })
  if (e instanceof multer.MulterError) return res.status(400).json({ error: "Выберите один файл до 30 МБ" })
  if (e instanceof z.ZodError || e instanceof SyntaxError)
    return res.status(400).json({ error: "Проверьте введённые данные" })
  console.error(e instanceof Error ? e.message : "Server error")
  res.status(500).json({ error: "Не удалось выполнить запрос. Попробуйте ещё раз." })
})
export default app
