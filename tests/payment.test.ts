import { test } from "node:test"
import assert from "node:assert/strict"
import type { Order } from "../lib/shop.ts"
import { mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
process.env.DATA_DIR = mkdtempSync(join(tmpdir(), "fg-test-"))
process.env.PAYMENT_MODE = "demo"
const { verified } = await import("../server/payment.ts")
test("Сверка платежа с заказом, валютой, суммой и режимом", () => {
  const order = { id: "invoice", total: 1515 } as Order
  const p = {
    id: "p",
    metadata: { order: "invoice" },
    test: false,
    status: "succeeded",
    paid: true,
    amount: { currency: "RUB", value: "1515.00" },
  }
  assert.equal(verified(p, order), true)
  for (const change of [
    { paid: false },
    { test: true },
    { status: "pending" },
    { metadata: { order: "other" } },
    { amount: { currency: "USD", value: "1515.00" } },
    { amount: { currency: "RUB", value: "1.00" } },
  ]) {
    assert.equal(verified({ ...p, ...change }, order), false)
  }
})
