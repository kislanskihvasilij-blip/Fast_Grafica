import { products } from "./shop"

// No tracking service, network calls or customer identifiers. Consumers can
// subscribe to this event after obtaining any required analytics consent.
type Step = "view_item" | "add_to_cart" | "begin_checkout" | "sign_up" | "order_created"
export function funnelStep(step: Step, demo: boolean, product?: string) {
  window.dispatchEvent(new CustomEvent("fastgrafica:step", { detail: { step, demo, product } }))
}

// An anonymous visit shouldn't require a database write for every click.
// Only catalogue IDs for this tab are transferred on login or registration.
const key = "fastgrafica.recent"
export function loadHistory(): string[] {
  try {
    const ids: unknown = JSON.parse(sessionStorage.getItem(key) || "[]")
    return Array.isArray(ids) ? ids.slice(0, 100).filter((id) => products.some((p) => p.id === id)) : []
  } catch {
    return []
  }
}
export function saveHistory(ids: string[]) {
  try {
    if (ids.length) sessionStorage.setItem(key, JSON.stringify(ids))
    else sessionStorage.removeItem(key)
  } catch {
    // When storage is disabled the current React session still keeps the list.
  }
}
