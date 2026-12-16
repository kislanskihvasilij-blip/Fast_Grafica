import { useEffect, useRef, useState } from "react"
import {
  ChevronDown,
  MapPin,
  UserRound,
  ShoppingCart,
  Menu,
  Moon,
  Sun,
  Check,
  ArrowRight,
} from "lucide-react"
import { defaultCity, initial, product, products, type Item, type Shop, type Spec } from "@/lib/shop"
import { Modal } from "@/components/ui/modal"
import { Catalog } from "@/components/catalog"
import { Info, City, pages } from "@/components/info"
import { Calculator, FileChoice } from "@/components/calculator"
import { Cart } from "@/components/cart"
import { Auth, Account } from "@/components/account"

const titles = {
  ...pages,
  city: "Ваш город",
  menu: "Меню",
  cart: "Корзина",
  checkout: "Оформление заказа",
  login: "Вход в кабинет",
  register: "Регистрация",
  account: "Личный кабинет",
  calc: "Калькулятор печати",
  upload: "Загрузите макет",
  success: "Заказ сохранён",
}
type Panel = keyof typeof titles | null
type Reply = { shop: Shop; file?: string; order?: string; redirect?: string }
async function apiFetch(endpoint: string, options: RequestInit) {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch("/api/" + endpoint, options)
    if (response.status !== 409 || attempt === 4) return response
    await new Promise((resolve) => setTimeout(resolve, 100 + Math.random() * 200 + attempt * 180))
  }
}
async function cloudUpload(file: File) {
  const request = await apiFetch("upload-token", {
    method: "POST",
    headers: { "X-Fast-Grafica": "1", "Content-Type": "application/json" },
    body: JSON.stringify({ size: file.size }),
  })
  const ticket = await request.json()
  if (!request.ok) throw new Error(ticket.error)
  const { put } = await import("@vercel/blob/client")
  await put(ticket.pathname, file, { access: "private", token: ticket.token, contentType: file.type })
  return { id: ticket.id, name: file.name }
}
function Logo() {
  return (
    <a className="logo" href="#" aria-label="Fast Grafica">
      <img src="/mark.svg" width="40" height="36" alt="" />
      Fast<span>Grafica</span>
    </a>
  )
}
export default function App() {
  const [shop, setShop] = useState<Shop | null>(null)
  const [panel, setPanel] = useState<Panel>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("")
  const [spec, setSpec] = useState(initial(products[0])),
    [edit, setEdit] = useState("")
  const [tab, setTab] = useState(0),
    [dark, setDark] = useState(document.documentElement.classList.contains("dark"))
  const [afterCity, setAfterCity] = useState<Panel>(null),
    [ordering, setOrdering] = useState(false),
    [fromAccount, setFromAccount] = useState(false)
  const lock = useRef(false),
    cityChosen = useRef(false)
  function open(p: Panel) {
    setPanel(p)
    setError("")
  }
  function account() {
    setTab(0)
    setOrdering(false)
    open(shop?.user ? "account" : "login")
  }
  function catalog() {
    open(null)
    setTimeout(() => document.getElementById("catalog")?.scrollIntoView(), 50)
  }
  function info(page: keyof typeof pages) {
    setFromAccount(panel === "account")
    open(page)
  }
  function city() {
    setAfterCity(panel === "menu" ? null : panel)
    open("city")
  }
  function close() {
    if (panel === "city") open(afterCity)
    else if (panel === "loyalty" && fromAccount) open("account")
    else if (panel === "checkout" || ((panel === "login" || panel === "register") && ordering)) open("cart")
    else open(null)
  }
  async function request(endpoint: string, data?: object): Promise<Reply | undefined> {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setError("")
    try {
      if (shop?.cloud && endpoint === "files" && data instanceof FormData) {
        const file = data.get("file")
        if (!(file instanceof File)) throw new Error()
        try {
          data = await cloudUpload(file)
        } catch {
          setError("Не удалось загрузить макет. Выберите PDF, PNG или JPEG до 30 МБ и повторите попытку.")
          return
        }
        endpoint = "uploaded"
      }
      const form = data instanceof FormData
      const res = await apiFetch(endpoint, {
        method: data ? "POST" : "GET",
        headers: { "X-Fast-Grafica": "1", ...(!form ? { "Content-Type": "application/json" } : {}) },
        body: data instanceof FormData ? data : JSON.stringify(data),
      })
      const answer = await res.json()
      if (!res.ok) {
        setError(answer.error || "Ошибка сервера")
        return
      }
      setShop(answer.shop)
      return answer
    } catch {
      setError("Нет связи с сервером. Проверьте подключение и повторите попытку.")
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  async function pay(id: string, returned = false) {
    const r = await request("pay", { id })
    if (!returned && r?.redirect) window.location.assign(r.redirect)
  }
  useEffect(() => {
    void request("shop").then((r) => {
      const id = new URLSearchParams(location.search).get("payment")
      if (id && r?.shop.orders.some((o) => o.id === id)) {
        history.replaceState(null, "", "/")
        open("account")
        void pay(id, true)
      }
    })
  }, [])
  function view(id: string) {
    setShop((prev) =>
      prev ? { ...prev, views: [{ product: id, created: Date.now() }, ...prev.views] } : prev,
    )
    void apiFetch("view", {
      method: "POST",
      headers: { "X-Fast-Grafica": "1", "Content-Type": "application/json" },
      body: JSON.stringify({ product: id }),
    }).catch(() => {})
  }
  function calc(s: Spec, id = "") {
    setEdit(id)
    setSpec(s)
    open("calc")
    view(s.product)
  }
  function pick(id: string) {
    calc(initial(product(id)))
  }
  function useArt(id: string) {
    calc(initial(products[0], id))
  }
  async function upload(f: File) {
    if (f.size > 30 * 1024 * 1024) {
      setError("Файл больше 30 МБ")
      return
    }
    const form = new FormData()
    form.append("file", f)
    const r = await request("files", form)
    if (!r?.file) return
    if (panel === "calc") setSpec({ ...spec, art: r.file })
    if (panel === "upload") useArt(r.file)
  }
  const locationButton = (
    <button className="location" onClick={city}>
      <MapPin />
      <span>{shop?.city || defaultCity}</span>
      <ChevronDown size={15} />
    </button>
  )
  const links = (
    <>
      <button onClick={() => info("how")}>Как заказать</button>
      <button onClick={() => info("delivery")}>Доставка и оплата</button>
      <button onClick={() => info("requirements")}>Требования к макету</button>
    </>
  )
  const theme = (
    <button
      className="round"
      onClick={() => {
        localStorage.theme = dark ? "light" : "dark"
        document.documentElement.classList.toggle("dark", !dark)
        setDark(!dark)
      }}
      aria-label={dark ? "Светлая тема" : "Тёмная тема"}
    >
      {dark ? <Sun /> : <Moon />}
    </button>
  )
  return (
    <>
      <header className="wrap">
        <Logo />
        {locationButton}
        <nav>{links}</nav>
        <div className="user-actions">
          <button className="signin" onClick={account} aria-label={shop?.user ? "Кабинет" : "Войти"}>
            <UserRound />
            <span>{shop?.user ? "Кабинет" : "Войти"}</span>
          </button>
          <button
            className="basket"
            onClick={() => open("cart")}
            aria-label={"Корзина, " + (shop?.cart.length || 0)}
          >
            <ShoppingCart />
            <span>Корзина</span>
            <b>{shop?.cart.length || 0}</b>
          </button>
          <button className="menu" aria-label="Меню" onClick={() => open("menu")}>
            <Menu />
          </button>
        </div>
      </header>
      {!panel && error && (
        <div className="wrap error">
          {error}{" "}
          <button className="link" onClick={() => request("shop")}>
            Повторить
          </button>
        </div>
      )}
      <Catalog shop={shop} pick={pick} calculate={() => pick("cards")} upload={() => open("upload")} />
      <footer className="wrap">
        <Logo />
        <div>
          {links}
          <button onClick={() => info("loyalty")}>Программа лояльности</button>
        </div>
        {theme}
      </footer>
      {panel && (
        <Modal
          key={panel}
          title={titles[panel]}
          large={panel === "calc"}
          busy={busy}
          error={error}
          close={close}
        >
          {!shop ? (
            <button className="link" onClick={() => request("shop")}>
              Обновить
            </button>
          ) : panel in pages ? (
            <Info page={panel as keyof typeof pages} shop={shop} />
          ) : panel === "menu" ? (
            <div className="mobile-links stack">
              {locationButton}
              {links}
              <button onClick={() => info("loyalty")}>Программа лояльности</button>
              {theme}
            </div>
          ) : panel === "city" ? (
            <City
              value={shop.city}
              save={async (city) => {
                if (await request("city", { city })) {
                  cityChosen.current = true
                  close()
                }
              }}
            />
          ) : panel === "login" || panel === "register" ? (
            <Auth
              register={panel === "register"}
              checkout={ordering}
              flip={() => open(panel === "login" ? "register" : "login")}
              submit={async (values) => {
                if (await request(panel, { ...values, keepCity: ordering || cityChosen.current }))
                  open(ordering ? "checkout" : "account")
              }}
            />
          ) : panel === "account" ? (
            <Account
              {...{ shop, tab, setTab, pay, useArt, upload, pick, catalog }}
              repeat={(s) => calc(s)}
              loyalty={() => info("loyalty")}
              logout={async () => {
                if (await request("logout", {})) {
                  cityChosen.current = false
                  open(null)
                }
              }}
              remove={(id) => request("remove-file", { id })}
            />
          ) : panel === "upload" ? (
            <div className="stack">
              <p className="muted">После загрузки выберите изделие и укажите параметры печати.</p>
              <FileChoice shop={shop} upload={upload} choose={useArt} />
            </div>
          ) : panel === "calc" ? (
            <Calculator
              {...{ shop, view, city, spec, upload }}
              edit={!!edit}
              update={setSpec}
              save={async () => {
                if (await request("cart", { spec, id: edit })) open("cart")
              }}
            />
          ) : panel === "cart" || panel === "checkout" ? (
            <Cart
              {...{ shop, catalog }}
              checkout={panel === "checkout"}
              edit={(i: Item) => calc(i.spec, i.id)}
              selectCity={city}
              remove={(id) => request("remove", { id })}
              next={() => {
                setOrdering(true)
                open(shop.user ? "checkout" : "register")
              }}
              order={async (data) => {
                const response = await request("checkout", data)
                if (response?.order) {
                  if (shop.demo) open("success")
                  else {
                    setTab(0)
                    open("account")
                    await pay(response.order)
                  }
                }
              }}
            />
          ) : (
            <div className="stack">
              <div className="success">
                <Check />
              </div>
              <h3>Тестовый заказ № {shop.orders[0]?.id.slice(0, 8).toUpperCase()}</h3>
              <p>
                Параметры и макеты сохранены в личном кабинете. Оплата и передача в производство отключены.
              </p>
              <button className="btn primary" onClick={account}>
                Мои заказы
                <ArrowRight />
              </button>
            </div>
          )}
        </Modal>
      )}
    </>
  )
}
