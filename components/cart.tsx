import { useState } from "react"
import { Pencil, Trash2, MapPin, ShoppingCart, ArrowRight } from "lucide-react"
import { describe, money, product, type Item, type Shop } from "@/lib/shop"
import "./order.css"

export type CheckoutDraft = { recipient?: string; phone?: string; address?: string; city?: string }
type CheckoutProps = {
  shop: Shop
  draft: { current: CheckoutDraft }
  order: (data: object) => void
}
function Checkout({ shop, draft, order }: CheckoutProps) {
  const [values, setValues] = useState<CheckoutDraft>(() => ({
    recipient: shop.user?.name ?? "",
    ...draft.current,
  }))
  const update = (patch: CheckoutDraft) => {
    draft.current = { ...values, ...patch }
    setValues(draft.current)
  }
  const example = () =>
    update({
      recipient: values.recipient?.trim() ? values.recipient : "Тестовый покупатель",
      phone: values.phone?.trim() ? values.phone : "+7 000 000-00-00",
      address: values.address?.trim() ? values.address : "Тестовая улица, дом 1",
      city: values.address?.trim() ? values.city : shop.city,
    })
  const checkAddress = values.address && values.city !== shop.city
  return (
    <form
      className="stack"
      autoComplete={shop.demo ? "off" : "on"}
      onSubmit={(e) => {
        e.preventDefault()
        const form = new FormData(e.currentTarget)
        order({
          ...Object.fromEntries(form),
          phone: String(form.get("phone")).replace(/[^+0-9]/g, ""),
          ids: shop.cart.map((i) => i.id),
          city: shop.city,
          total: shop.bill.total,
          demo: shop.demo,
        })
      }}
    >
      {shop.demo && (
        <div className="note demo-order">
          Используйте вымышленные данные. Деньги не спишутся, заказ не уйдёт в печать.
          <button
            type="button"
            className="link"
            onClick={example}
            disabled={!!(values.recipient?.trim() && values.phone?.trim() && values.address?.trim())}
          >
            Заполнить пример
          </button>
        </div>
      )}
      <label>
        Получатель
        <input
          name="recipient"
          minLength={2}
          maxLength={90}
          value={values.recipient ?? ""}
          onChange={(e) => update({ recipient: e.target.value })}
          autoComplete={shop.demo ? "off" : "name"}
          required
        />
      </label>
      <label>
        Телефон
        <input
          type="tel"
          required
          pattern="(?:\+7|7|8)(?:[ \(\)\-]*[0-9]){10}"
          title="Российский номер из 11 цифр с +7, 7 или 8"
          name="phone"
          value={values.phone ?? ""}
          onChange={(e) => update({ phone: e.target.value })}
          placeholder="+7 999 123-45-67"
          autoComplete={shop.demo ? "off" : "tel"}
        />
      </label>
      <label>
        Адрес доставки · {shop.city}
        <input
          name="address"
          placeholder="Улица, дом, квартира, индекс"
          minLength={6}
          maxLength={300}
          required
          value={values.address ?? ""}
          onChange={(e) => update({ address: e.target.value, city: shop.city })}
          aria-describedby={checkAddress ? "check-address" : undefined}
          autoComplete={shop.demo ? "off" : "street-address"}
        />
      </label>
      {checkAddress && (
        <small className="order-warning" id="check-address" role="status">
          Город изменился. Проверьте адрес доставки.
        </small>
      )}
      <button className="btn primary">
        {shop.demo ? "Оформить тестовый заказ" : "Оплатить " + money(shop.bill.total)}
      </button>
    </form>
  )
}
export function Cart({
  shop,
  checkout,
  edit,
  remove,
  selectCity,
  next,
  order,
  catalog,
  draft,
  register,
  back,
}: CheckoutProps & {
  checkout: boolean
  edit: (i: Item) => void
  remove: (id: string) => void
  selectCity: () => void
  next: () => void
  catalog: () => void
  register: () => void
  back: () => void
}) {
  const bill = shop.bill
  const unavailable = bill.rows.some((i) => !i.quote)
  if (!bill.rows.length)
    return (
      <div className="empty">
        <ShoppingCart />
        Ваша корзина пуста
        <button className="btn primary" onClick={catalog}>
          Выбрать продукцию
        </button>
      </div>
    )
  return (
    <div className="stack print-cart">
      {checkout && shop.demo && !shop.user && (
        <div className="guest-order">
          <b>Без регистрации</b>
          <small>Гостевой заказ доступен только в текущей сессии браузера.</small>
          <button className="link" onClick={register}>
            Войти или зарегистрироваться
          </button>
        </div>
      )}
      <button
        className="link location"
        onClick={selectCity}
        aria-label={"Сменить город доставки, " + shop.city}
      >
        <MapPin />
        {shop.city}
        <ArrowRight />
      </button>
      {bill.rows.map((i) => (
        <div key={i.id} className="record">
          <img src={"/" + i.spec.product + ".webp"} alt="" loading="lazy" />
          <div>
            <h3>{product(i.spec.product).name}</h3>
            <small>{describe(i.spec)}</small>
            <small>{shop.files.find((f) => f.id === i.spec.art)?.name || "Макет по заданию"}</small>
            {i.quote && (
              <small>
                {i.quote.name} · {i.quote.city}
              </small>
            )}
            {i.spec.notes && <small>{i.spec.notes}</small>}
          </div>
          <div className="text-right">
            <b>{i.quote ? money(i.quote.price) : "Недоступно"}</b>
            {!checkout && (
              <div className="flex gap-1 justify-end mt-2">
                <button aria-label="Изменить" className="round" onClick={() => edit(i)}>
                  <Pencil />
                </button>
                <button aria-label="Удалить из корзины" className="round" onClick={() => remove(i.id)}>
                  <Trash2 />
                </button>
              </div>
            )}
          </div>
        </div>
      ))}
      {unavailable ? (
        <p className="note" role="status">
          Не все позиции доступны. Измените город или параметры товара в корзине, чтобы узнать итоговую сумму.
        </p>
      ) : (
        <div className="cost stack">
          <div className="between">
            Товары и услуги<b>{money(bill.sum)}</b>
          </div>
          {bill.pct > 0 && (
            <div className="between">
              Скидка {bill.pct}%<b>−{money(bill.discount)}</b>
            </div>
          )}
          <div className="between">
            Доставка до двери<b>{money(bill.delivery)}</b>
          </div>
          <div className="between total">
            Итого<strong>{money(bill.total)}</strong>
          </div>
        </div>
      )}
      {checkout ? (
        <>
          {!unavailable && <Checkout {...{ shop, draft, order }} />}
          <button className="link" onClick={back}>
            Вернуться в корзину
          </button>
        </>
      ) : (
        <>
          {shop.demo && (
            <p className="note">
              Тестовый заказ{!shop.user && " без регистрации"}. Оплаты и печати не будет.
            </p>
          )}
          <div className="cart-actions">
            <button className="btn primary" disabled={unavailable} onClick={next}>
              Оформить заказ
              <ArrowRight />
            </button>
          </div>
          <button className="link" onClick={catalog}>
            Продолжить покупки
          </button>
        </>
      )}
    </div>
  )
}
