import { mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { root, live } from "./config.ts"
import { all, one, run } from "./db.ts"
import { product, describe, type Order } from "../lib/shop.ts"

// Operator-only local console. No remote endpoint exposes a production file.
const [, , cmd, id, stage] = process.argv
const statuses = ["Оплачен", "В печати", "Передан в доставку", "Доставлен"]
type RecordRow = { id: string; status: string; detail: string; owner: string }
function byId() {
  const row = one<RecordRow>("SELECT * FROM orders WHERE paid IS NOT NULL AND id=?", id)
  if (!row) throw Error("Укажите полный идентификатор оплаченного заказа из списка")
  return row
}
if (!live) console.info("Демонстрационная база. Не передавайте файлы в производство.")
switch (cmd) {
  case "list":
    for (const row of all<RecordRow>("SELECT * FROM orders WHERE paid IS NOT NULL ORDER BY created DESC")) {
      const o: Order = JSON.parse(row.detail)
      console.log(
        o.id,
        new Date(o.created).toLocaleString("ru-RU"),
        row.status,
        o.city,
        o.total + " ₽",
        o.rows.map((i) => i.quote?.name).join(", "),
      )
    }
    break
  case "export": {
    const row = byId()
    const o: Order = JSON.parse(row.detail)
    const dir = join(root, "exports", row.id)
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, "order.json"), JSON.stringify({ ...o, status: row.status }, null, 2))
    for (const [index, item] of o.rows.entries()) {
      const file = one<{ bytes: Uint8Array; mime: string }>(
        "SELECT bytes,mime FROM art WHERE id=? AND owner=?",
        item.spec.art,
        row.owner,
      )
      if (item.spec.art && !file) throw Error("Отсутствует исходный макет")
      const sub = join(dir, "item-" + (index + 1))
      mkdirSync(sub, { recursive: true })
      const title = o.demo ? "ТЕСТ. НЕ ПЕЧАТАТЬ." : "Задание на печать"
      const info = [
        title,
        "Номер " + o.id,
        "Подрядчик " + item.quote!.name + " (" + item.quote!.city + ")",
        product(item.spec.product).name,
        describe(item.spec),
        ...(!file
          ? ["Сначала подготовить и согласовать макет с заказчиком. Печать до согласования запрещена."]
          : []),
        "Комментарий заказчика",
        item.spec.notes,
      ]
      writeFileSync(join(sub, "job.txt"), info.join("\n"))
      if (file) writeFileSync(join(sub, "print." + file.mime.split("/")[1]), file.bytes)
    }
    console.log(dir)
    break
  }
  case "advance": {
    const row = byId()
    const idx = statuses.indexOf(row.status)
    if (!live || idx === -1 || !stage || stage !== statuses[idx + 1])
      throw Error("Разрешён только следующий статус оплаченного заказа в рабочей базе")
    if (!run("UPDATE orders SET status=? WHERE id=? AND status=?", stage, row.id, row.status).changes)
      throw Error("Статус изменился")
    console.log(row.id, stage)
    break
  }
  default:
    console.info('npm run orders -- list | export UUID | advance UUID "В печати"')
}
