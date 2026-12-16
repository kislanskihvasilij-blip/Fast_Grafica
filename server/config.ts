import { readFileSync, mkdirSync } from "node:fs"
import { resolve } from "node:path"
import { z } from "zod"
import { demo } from "./demo.ts"
import type { Rates } from "../lib/shop.ts"

export const cloud = process.env.VERCEL === "1"
export const live = process.env.PAYMENT_MODE === "yookassa"
export const root = resolve(process.env.DATA_DIR || "data", live ? "live" : "demo")
if (!cloud) mkdirSync(root, { recursive: true })
if (cloud && live) throw Error("Для боевых платежей используйте сервер с постоянной БД")
const amount = z.number().int().min(0).max(10000000)
const rate = z.number().min(0).max(100000)
const factor = z.number().positive().max(100)
const schema = z.object({
  markupPercent: z.number().gt(55).max(1000).default(60),
  vendors: z
    .array(
      z.object({
        name: z.string().min(1),
        city: z.string().min(1),
        ships: z.boolean(),
        setup: amount,
        minimum: amount,
        rates: z.record(z.string(), z.number().positive().max(100000)),
        exclude: z.array(z.string()).optional(),
      }),
    )
    .min(1),
  materials: z.tuple([factor, factor, factor]),
  finishing: z.object({
    laminateWide: rate,
    laminate: rate,
    cut: rate,
    contour: rate,
    weed: rate,
    mount: rate,
    hem: rate,
    frame: rate,
    back: rate,
    eyelet: rate,
  }),
  services: z
    .object({
      check: amount,
      consult: amount,
      design: amount.min(500),
      layout: amount.default(1000),
      creative: amount.default(1500),
    })
    .refine((v) => v.design < v.layout && v.layout < v.creative, "Проверьте цены на макет"),
  shipping: z.object({ local: amount, remote: amount }),
  levels: z.array(z.tuple([amount, z.number().int().min(0).max(99)])),
})
if (
  live &&
  (!process.env.SHOP_ID ||
    !process.env.SHOP_SECRET ||
    !process.env.PUBLIC_URL?.startsWith("https://") ||
    !process.env.RATES_FILE)
)
  throw new Error("Укажите SHOP_ID, SHOP_SECRET, PUBLIC_URL и RATES_FILE.")
export const rates: Rates = process.env.RATES_FILE
  ? schema.parse(JSON.parse(readFileSync(process.env.RATES_FILE, "utf8").replace(/^\uFEFF/, "")))
  : demo
