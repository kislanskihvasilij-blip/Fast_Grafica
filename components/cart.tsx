import { Pencil, Trash2, MapPin, ShoppingCart, ArrowRight } from "lucide-react"
import { describe, money, product, type Item, type Shop } from "@/lib/shop"
export function Cart({
  shop,
  checkout,
  edit,
  remove,
  selectCity,
  next,
  order,
  catalog,
}: {
  shop: Shop
  checkout: boolean
  edit: (i: Item) => void
  remove: (id: string) => void
  selectCity: () => void
  next: () => void
  order: (data: object) => void
  catalog: () => void
}) {
  const bill = shop.bill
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
    <div className="stack">
      <button className="link location" onClick={selectCity}>
        <MapPin />
        {shop.city}
        <ArrowRight />
      </button>
      {bill.rows.map((i) => (
        <div key={i.id} className="record">
          <img src={"/" + i.spec.product + ".webp"} alt="" />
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
      {shop.demo && (
        <p className="note">
          Тестовое оформление с условными тарифами. Деньги не спишутся, заказ не будет отправлен в печать.
          Используйте вымышленные данные.
        </p>
      )}
      {checkout ? (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            const form = new FormData(e.currentTarget)
            order({
              ...Object.fromEntries(form),
              phone: String(form.get("phone")).replace(/[^+0-9]/g, ""),
              ids: shop.cart.map((i) => i.id),
              city: shop.city,
              total: bill.total,
              demo: shop.demo,
            })
          }}
        >
          <label>
            Получатель
            <input
              name="recipient"
              minLength={2}
              maxLength={90}
              defaultValue={shop.user?.name}
              autoComplete="name"
              required
            />
          </label>
          <label>
            Телефон
            <input
              type="tel"
              required
              pattern="(?:\+7|7|8)(?:[ \(\)\-]*[0-9]){10}"
              title="Российский номер из 11 цифр с +7 или 8"
              name="phone"
              placeholder="+7 999 123-45-67"
              autoComplete="tel"
            />
          </label>
          <label>
            Адрес доставки в населённом пункте «{shop.city}»
            <input
              name="address"
              placeholder="Улица, дом, квартира, индекс"
              minLength={6}
              maxLength={300}
              required
              autoComplete="street-address"
            />
          </label>
          <button disabled={bill.rows.some((i) => !i.quote)} className="btn primary">
            {shop.demo ? "Оформить тестовый заказ" : "Оплатить " + money(bill.total)}
          </button>
        </form>
      ) : (
        <>
          <button className="btn primary" disabled={bill.rows.some((i) => !i.quote)} onClick={next}>
            Оформить заказ
            <ArrowRight />
          </button>
          <button className="link" onClick={catalog}>
            Продолжить покупки
          </button>
        </>
      )}
    </div>
  )
}
