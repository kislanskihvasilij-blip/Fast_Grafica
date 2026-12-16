import type { Rates } from "../lib/shop.ts"

const base = {
  cards: 4.5,
  stickers: 9,
  banner: 580,
  booklet: 19,
  film: 680,
  canvas: 2100,
  flyer: 6,
  calendar: 190,
  poster: 980,
}
const locations = [
  "Москва",
  "Санкт-Петербург",
  "Казань",
  "Краснодар",
  "Екатеринбург",
  "Новосибирск",
  "Ростов-на-Дону",
  "Нижний Новгород",
]
// Fixtures only. Real partners are loaded from a separate file.
export const demo: Rates = {
  markupPercent: 60,
  vendors: locations.flatMap((city, i) =>
    [0, 1].map((n) => ({
      name: "Демо-цех " + (i + 1) + (n ? "Б" : "А"),
      city,
      ships: i === 0,
      setup: n ? 210 : 90,
      minimum: n ? 400 : 250,
      rates: Object.fromEntries(
        Object.entries(base).map(([id, rate]) => [
          id,
          Math.round(rate * (100 + i * 2) * (n ? 83 : 100)) / 10000,
        ]),
      ),
      exclude: n ? ["frame"] : [],
    })),
  ),
  materials: [1, 1.22, 1.5],
  finishing: {
    laminateWide: 210,
    laminate: 1.6,
    cut: 12,
    contour: 24,
    weed: 350,
    mount: 195,
    hem: 65,
    frame: 340,
    back: 2,
    eyelet: 15,
  },
  shipping: { local: 350, remote: 590 },
  services: { check: 200, consult: 200, design: 500, layout: 1000, creative: 1500 },
  levels: [
    [50000, 5],
    [100000, 7],
    [150000, 10],
  ],
}
