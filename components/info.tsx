import { useState } from "react"
import { cities, normalize, money, type Shop } from "@/lib/shop"
export const pages = {
  how: "Как заказать",
  delivery: "Доставка и оплата",
  requirements: "Требования к макету",
  loyalty: "Программа лояльности",
}
export function Info({ page, shop }: { page: keyof typeof pages; shop: Shop }) {
  const r = shop.rates
  return (
    <div className="info stack">
      {page === "how" ? (
        <>
          <h3>1. Выберите город и продукцию</h3>
          <p>
            Откройте карточку товара. Укажите материал, формат и тираж. Цена изменится сразу после выбора
            параметров.
          </p>
          <h3>2. Загрузите макет</h3>
          <p>
            Проверьте пропорции на модели, добавьте обработку и при необходимости помощь специалиста. Для
            каждого макета добавьте отдельную позицию в корзину.
          </p>
          <h3>3. Оформите заказ</h3>
          <p>
            Войдите или зарегистрируйтесь, укажите получателя и адрес доставки. Заказ и исходные файлы
            сохранятся в кабинете.
          </p>
        </>
      ) : page === "delivery" ? (
        <>
          <h3>Доставка до двери</h3>
          <p>
            Если в вашем городе есть подходящие типографии, выбираем самое выгодное предложение среди них.
            Если нет, подбираем исполнителя с отправкой по России.
          </p>
          <div className="between">
            Печать в вашем городе<b>{money(r.shipping.local)}</b>
          </div>
          <div className="between">
            Отправка из другого города<b>{money(r.shipping.remote)}</b>
          </div>
          <p>
            Стоимость доставки указана за весь заказ. Срок зависит от тиража и адреса. Дату согласуем после
            проверки макета.
          </p>
          <h3>Оплата</h3>
          <p>
            {shop.demo
              ? "Сейчас доступна только проверка оформления. Банковская карта не требуется."
              : "Оплатите заказ на странице ЮKassa. Статус платежа появится в кабинете."}
          </p>
        </>
      ) : page === "requirements" ? (
        <>
          <h3>Файл для печати</h3>
          <p>
            Один PDF, JPG или PNG на позицию, до 30 МБ. Для двусторонней печати загрузите PDF из двух страниц
            в порядке «лицо, оборот».
          </p>
          <h3>Размер и поля</h3>
          <p>
            Подготовьте макет в масштабе 1:1. Для полиграфии добавьте по 2 мм под обрез с каждой стороны.
            Отступите от линии реза минимум 3 мм для текста и логотипов.
          </p>
          <h3>Изображения и цвет</h3>
          <p>
            Рекомендуем 300 dpi для бумаги и 100–150 dpi для крупного формата. Для PDF используйте CMYK,
            встроенные шрифты или кривые. На экране цвета могут отличаться от оттиска.
          </p>
          <p>
            Для контурной резки укажите контур на отдельном слое PDF. При сомнениях добавьте проверку макета в
            калькуляторе.
          </p>
        </>
      ) : (
        <>
          <p>
            Суммируем оплаченные за календарный месяц заказы без доставки, по московскому времени. Скидка
            действует на следующие заказы до конца месяца.
          </p>
          {r.levels.map(([n, d]) => (
            <div key={n} className="between">
              От {money(n)} <b>{d}%</b>
            </div>
          ))}
        </>
      )}
      {shop.demo && (
        <p className="note">
          Тестовый режим. Цены и исполнители приведены для примера. Деньги не списываются, заказы не уходят в
          печать.
        </p>
      )}
    </div>
  )
}
export function City({ value, save }: { value: string; save: (city: string) => void }) {
  const [input, setInput] = useState(value)
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        save(input.trim())
      }}
    >
      <label>
        Город доставки
        <input
          required
          minLength={2}
          maxLength={85}
          value={input}
          onFocus={(e) => e.target.select()}
          onChange={(e) => setInput(e.target.value)}
        />
      </label>
      <p className="muted">Введите любой населённый пункт России или выберите из списка.</p>
      <div className="city-list">
        {cities
          .filter((c) => input === value || normalize(c).includes(normalize(input)))
          .map((c) => (
            <button type="button" className="link" key={c} onClick={() => save(c)}>
              {c}
            </button>
          ))}
      </div>
      <button className="btn primary" disabled={input.trim().length < 2}>
        Выбрать город
      </button>
    </form>
  )
}
