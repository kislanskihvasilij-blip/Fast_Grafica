import { one, run } from "./db.ts"
import { live } from "./config.ts"
import type { Order } from "../lib/shop.ts"

type Payment = {
  id: string
  status: string
  paid: boolean
  test: boolean
  amount: { value: string; currency: string }
  metadata: { order: string }
  confirmation?: { confirmation_url: string }
}
async function request(payment?: string, order?: Order): Promise<Payment> {
  const auth = Buffer.from(process.env.SHOP_ID + ":" + process.env.SHOP_SECRET).toString("base64")
  const res = await fetch(
    "https://api.yookassa.ru/v3/payments" + (payment ? "/" + encodeURIComponent(payment) : ""),
    {
      method: order ? "POST" : "GET",
      headers: {
        Authorization: "Basic " + auth,
        "Content-Type": "application/json",
        ...(order ? { "Idempotence-Key": order.id } : {}),
      },
      signal: AbortSignal.timeout(12000),
      body: order
        ? JSON.stringify({
            amount: { value: order.total.toFixed(2), currency: "RUB" },
            capture: true,
            confirmation: {
              type: "redirect",
              return_url: new URL("/?payment=" + order.id, process.env.PUBLIC_URL).href,
            },
            description: "Fast Grafica " + order.id,
            metadata: { order: order.id },
          })
        : undefined,
    },
  )
  if (!res.ok) throw Error("Сервис оплаты недоступен")
  return (await res.json()) as Payment
}
export function verified(p: Payment, o: Order) {
  return (
    p.status === "succeeded" &&
    p.paid === true &&
    p.test === false &&
    p.metadata?.order === o.id &&
    p.amount.currency === "RUB" &&
    p.amount.value === o.total.toFixed(2)
  )
}
export async function pay(id: string, owner: string) {
  const row = one<{ payment: string | null; detail: string; created: number }>(
    "SELECT payment,detail,created FROM orders WHERE owner=? AND id=? AND paid IS NULL AND status='Ожидает оплаты'",
    owner,
    id,
  )
  if (!row || !live) return null
  const order: Order = JSON.parse(row.detail)
  if (!row.payment && Date.now() - row.created > 23 * 3600000) {
    run("UPDATE orders SET status='Срок оплаты истёк' WHERE id=? AND payment IS NULL", id)
    return null
  }
  const p = row.payment ? await request(row.payment) : await request(undefined, order)
  if (!p.id || (row.payment && p.id !== row.payment) || p.metadata?.order !== id || p.test !== false)
    throw Error("Проверьте параметры платежа")
  run("UPDATE orders SET payment=? WHERE id=? AND payment IS NULL", p.id, id)
  if (verified(p, order)) {
    run(
      "UPDATE orders SET paid=?,status='Оплачен' WHERE id=? AND payment=? AND paid IS NULL",
      Date.now(),
      id,
      p.id,
    )
  } else if (p.status === "canceled") {
    run("UPDATE orders SET status='Платёж отменён' WHERE id=? AND payment=? AND paid IS NULL", id, p.id)
  } else if (p.status === "pending" && p.confirmation?.confirmation_url.startsWith("https://"))
    return p.confirmation.confirmation_url
  return null
}
