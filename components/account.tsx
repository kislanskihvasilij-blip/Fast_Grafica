import { useState, type FormEvent, type ReactNode } from "react"
import {
  FileText,
  Download,
  LogOut,
  Trash2,
  ArrowRight,
  Plus,
  Repeat2,
  Eye,
  EyeOff,
  Package,
  Upload,
  ChevronRight,
} from "lucide-react"
import { money, tier, product, describe, type Shop, type Order, type Spec } from "@/lib/shop"
import { Uploader } from "./calculator"
export const date = (n: number) =>
  new Date(n).toLocaleString("ru-RU", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
export function Auth({
  register,
  flip,
  submit,
  checkout,
  demo,
}: {
  register: boolean
  flip: () => void
  submit: (v: object) => void
  checkout: boolean
  demo: boolean
}) {
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [visible, setVisible] = useState(false)
  return (
    <form
      className="stack order-auth"
      onSubmit={(e: FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        submit(Object.fromEntries(new FormData(e.currentTarget)))
      }}
    >
      <p className="muted">
        {checkout
          ? "Корзина и макеты сохранятся. После входа проверьте состав заказа и укажите адрес доставки."
          : "В кабинете хранятся ваши макеты, заказы и персональная скидка."}
      </p>
      {demo && <p className="note">Тестовый кабинет. Используйте вымышленные данные и отдельный пароль.</p>}
      {register && (
        <label>
          Имя
          <input
            name="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete={demo ? "off" : "name"}
            minLength={2}
            maxLength={90}
            required
          />
        </label>
      )}
      <label>
        Электронная почта
        <input
          type="email"
          name="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete={demo ? "off" : "username"}
          maxLength={200}
          required
        />
      </label>
      <div className="order-password">
        <label htmlFor="account-password">Пароль</label>
        <input
          key={register ? "new" : "current"}
          id="account-password"
          name="password"
          type={visible ? "text" : "password"}
          placeholder="Не менее 8 символов"
          autoComplete={register ? "new-password" : "current-password"}
          minLength={8}
          maxLength={128}
          required
        />
        <button
          type="button"
          aria-label={visible ? "Скрыть введённые символы" : "Показать введённые символы"}
          onClick={() => setVisible((v) => !v)}
        >
          {visible ? <EyeOff /> : <Eye />}
        </button>
      </div>
      <button className="btn primary">{register ? "Зарегистрироваться" : "Войти"}</button>
      <button
        type="button"
        className="link"
        onClick={() => {
          setVisible(false)
          flip()
        }}
      >
        {register ? "Уже есть аккаунт? Войти" : "Создать аккаунт"}
      </button>
    </form>
  )
}
export function PastOrder({
  order: o,
  shop,
  pay,
  repeat,
}: {
  order: Order
  shop: Shop
  pay: (id: string) => void
  repeat: (spec: Spec) => void
}) {
  return (
    <details className="past" open={shop.orders[0]?.id === o.id}>
      <summary>
        <ChevronRight />
        <span>
          № {o.id.slice(0, 8).toUpperCase()} · {o.status}
          <small>{date(o.created)}</small>
        </span>
        <b>{money(o.total)}</b>
      </summary>
      <div className="stack">
        {o.rows.map((i) => (
          <div key={i.id} className="record">
            <img src={"/" + i.spec.product + ".webp"} alt="" loading="lazy" />
            <div>
              <b>{product(i.spec.product).name}</b>
              <small>{describe(i.spec)}</small>
              {i.quote && (
                <small>
                  {i.quote.name} · {money(i.quote.price)}
                </small>
              )}
              {i.spec.notes && <p>{i.spec.notes}</p>}
              {i.spec.art ? (
                <a
                  className="link"
                  href={"/api/files/" + i.spec.art}
                  download={shop.files.find((f) => f.id === i.spec.art)?.name}
                >
                  <Download />
                  Макет
                </a>
              ) : (
                <small>Макет по заданию</small>
              )}
            </div>
            <button className="link" onClick={() => repeat(i.spec)}>
              <Repeat2 />
              Повторить
            </button>
          </div>
        ))}
        <div>
          {o.city}, {o.address}
          <small>
            {o.recipient} · {o.phone}
          </small>
        </div>
        <div className="between">
          Доставка<b>{money(o.delivery)}</b>
        </div>
        {!!o.discount && (
          <div className="between">
            Скидка<b>{money(o.discount)}</b>
          </div>
        )}
        {o.status === "Ожидает оплаты" && (
          <button className="btn primary" onClick={() => pay(o.id)}>
            Перейти к оплате
          </button>
        )}
      </div>
    </details>
  )
}
type Props = {
  shop: Shop
  tab: number
  setTab: (n: number) => void
  logout: () => void
  loyalty: () => void
  repeat: (s: Spec) => void
  pick: (p: string) => void
  pay: (id: string) => void
  useArt: (id: string) => void
  remove: (id: string) => void
  upload: (file: File) => void
  catalog: () => void
}
export function Account({
  shop,
  tab,
  setTab,
  logout,
  loyalty,
  repeat,
  pick,
  pay,
  useArt,
  remove,
  upload,
  catalog,
}: Props) {
  const user = shop.user!
  const events: { time: number; node: ReactNode }[] = []
  if (tab === 3 || tab === 2)
    for (const v of shop.views)
      events.push({
        time: v.created,
        node: (
          <button className="event" onClick={() => pick(v.product)}>
            <Eye />
            <span>
              Просмотр · {product(v.product).name}
              <small>{date(v.created)}</small>
            </span>
            <ArrowRight />
          </button>
        ),
      })
  if (tab === 3) {
    for (const f of shop.files)
      events.push({
        time: f.created,
        node: (
          <button className="event" onClick={() => useArt(f.id)}>
            <Upload />
            <span>
              Загружен макет · {f.name}
              <small>{date(f.created)}</small>
            </span>
            <ArrowRight />
          </button>
        ),
      })
    for (const o of shop.orders)
      events.push({
        time: o.created,
        node: (
          <button className="event" onClick={() => setTab(0)}>
            <Package />
            <span>
              Заказ № {o.id.slice(0, 8).toUpperCase()} · {money(o.total)}
              <small>{date(o.created)}</small>
            </span>
            <ArrowRight />
          </button>
        ),
      })
  }
  return (
    <div className="stack">
      <div className="between">
        <div>
          <h3>{user.name}</h3>
          <small>{user.email}</small>
        </div>
        <button className="link" onClick={logout}>
          <LogOut />
          Выйти
        </button>
      </div>
      <button className="between loyalty" onClick={loyalty}>
        <span>За месяц · {money(shop.turnover)}</span>
        <b>
          Скидка {tier(shop.turnover, shop.rates)}% <ChevronRight />
        </b>
      </button>
      <div className="tabs">
        {["Заказы", "Макеты", "Просмотры", "Вся история"].map((t, i) => (
          <button aria-pressed={i === tab} key={t} onClick={() => setTab(i)}>
            {t}
          </button>
        ))}
      </div>
      {tab === 0 &&
        (!shop.orders.length ? (
          <div className="empty">
            <Package />У вас ещё нет заказов
            <button className="link" onClick={catalog}>
              Открыть каталог
            </button>
          </div>
        ) : (
          shop.orders.map((o) => <PastOrder key={o.id} shop={shop} order={o} repeat={repeat} pay={pay} />)
        ))}
      {tab === 1 && (
        <>
          <Uploader upload={upload} demo={shop.demo} />
          {shop.files.map((f) => (
            <div className="record" key={f.id}>
              <FileText />
              <div>
                <b>{f.name}</b>
                <small>
                  {date(f.created)} · {Math.ceil(f.size / 1024)} КБ
                </small>
                <button className="link" onClick={() => useArt(f.id)}>
                  <Plus />
                  Рассчитать печать
                </button>
              </div>
              <div className="flex gap-2">
                <a className="round" href={"/api/files/" + f.id} download={f.name} aria-label="Скачать">
                  <Download />
                </a>
                <button
                  aria-label="Удалить макет"
                  className="round"
                  onClick={() => {
                    if (confirm("Удалить макет «" + f.name + "»?")) remove(f.id)
                  }}
                >
                  <Trash2 />
                </button>
              </div>
            </div>
          ))}
        </>
      )}
      {tab >= 2 &&
        (!events.length ? (
          <div className="empty">Событий пока нет</div>
        ) : (
          events.sort((a, b) => b.time - a.time).map((e, i) => <div key={i}>{e.node}</div>)
        ))}
    </div>
  )
}
