import { DatabaseSync, type SQLInputValue } from "node:sqlite"
import { join } from "node:path"
import { root } from "./config.ts"
import type { Order } from "../lib/shop.ts"

export const db = new DatabaseSync(join(root, "shop.sqlite"))
db.exec(`
PRAGMA journal_mode=WAL;
PRAGMA busy_timeout=5000;
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,email TEXT UNIQUE,name TEXT,pass TEXT,city TEXT DEFAULT 'Краснодар',created INTEGER);
CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY,owner TEXT,expires INTEGER);
CREATE TABLE IF NOT EXISTS art(id TEXT PRIMARY KEY,owner TEXT,name TEXT,mime TEXT,size INTEGER,created INTEGER,bytes BLOB);
CREATE TABLE IF NOT EXISTS views(owner TEXT,product TEXT,created INTEGER);
CREATE TABLE IF NOT EXISTS cart(id TEXT PRIMARY KEY,owner TEXT,spec TEXT);
CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY,owner TEXT,created INTEGER,detail TEXT,payment TEXT UNIQUE,paid INTEGER,status TEXT);
CREATE INDEX IF NOT EXISTS orders_owner ON orders(owner);
CREATE INDEX IF NOT EXISTS art_owner ON art(owner);
CREATE INDEX IF NOT EXISTS viewed ON views(owner);
`)
export const one = <T>(q: string, ...args: SQLInputValue[]) => db.prepare(q).get(...args) as T | undefined
export const all = <T>(q: string, ...args: SQLInputValue[]) => db.prepare(q).all(...args) as T[]
export const run = (q: string, ...args: SQLInputValue[]) => db.prepare(q).run(...args)
export function atomic<T>(fn: () => T) {
  db.exec("BEGIN IMMEDIATE")
  try {
    const x = fn()
    db.exec("COMMIT")
    return x
  } catch (e) {
    db.exec("ROLLBACK")
    throw e
  }
}
export function orders(owner: string) {
  return all<{ detail: string; status: string }>(
    "SELECT detail,status FROM orders WHERE owner=? ORDER BY created DESC",
    owner,
  ).map((o) => ({ ...JSON.parse(o.detail), status: o.status }) as Order)
}
export function cleanup() {
  run("DELETE FROM sessions WHERE expires<?", Date.now())
  atomic(() => {
    for (const t of ["art", "cart", "views", "users"]) {
      const key = t === "users" ? "id" : "owner"
      run(
        "DELETE FROM " +
          t +
          " WHERE " +
          key +
          " IN (SELECT id FROM users WHERE email IS NULL AND created<? AND id NOT IN (SELECT owner FROM sessions))",
        Date.now() - 86400000,
      )
    }
  })
}
