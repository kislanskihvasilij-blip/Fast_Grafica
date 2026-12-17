import { DatabaseSync, type SQLInputValue } from "node:sqlite"
import { join } from "node:path"
import { root } from "./config.ts"
import type { Order } from "../lib/shop.ts"

import { AsyncLocalStorage } from "node:async_hooks"
import { randomUUID } from "node:crypto"
import { readFileSync, writeFileSync, unlinkSync, existsSync } from "node:fs"
import { tmpdir } from "node:os"
import type { RequestHandler } from "express"
import { get, put } from "@vercel/blob"
import { cloud } from "./config.ts"

const objectKey = "fastgrafica/demo/shop.sqlite"
interface State {
  db: DatabaseSync
  path: string
  etag?: string
}
const current = new AsyncLocalStorage<State>()
function open(path: string) {
  const db = new DatabaseSync(path)
  if (!cloud) db.exec("PRAGMA journal_mode=WAL;")
  db.exec(`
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
  return db
}
const local = cloud ? null : open(join(root, "shop.sqlite"))
function database() {
  const db = local ?? current.getStore()?.db
  if (!db) throw Error("Missing database context")
  return db
}

// Each request works on its own copy. A changed ETag rejects a stale commit
// before the session cookie or any successful response is sent.
export const withDatabase: RequestHandler = async (_req, res, next) => {
  if (local) return next()
  const source = await get(objectKey, { access: "private", useCache: false })
  const path = join(tmpdir(), randomUUID() + ".sqlite")
  if (source) {
    if (!source.stream) throw Error("Invalid snapshot")
    writeFileSync(path, new Uint8Array(await new Response(source.stream).arrayBuffer()), { mode: 0o600 })
  }
  const db = open(path)
  res.once("close", () => {
    db.close()
    if (existsSync(path)) unlinkSync(path)
  })
  // A compressed GET prepends W/ to the same entity tag returned by HEAD.
  // Blob's conditional PUT only accepts the original quoted tag.
  const etag = source?.blob.etag.replace(/^W\//, "")
  current.run({ db, path, etag }, () => next())
}
export async function persist() {
  const state = current.getStore()
  if (!state || !state.db.prepare("SELECT total_changes() n").get()?.n) return
  await put(objectKey, readFileSync(state.path), {
    access: "private",
    addRandomSuffix: false,
    contentType: "application/octet-stream",
    ...(state.etag ? { ifMatch: state.etag } : { allowOverwrite: false }),
  })
}
export const one = <T>(q: string, ...args: SQLInputValue[]) =>
  database()
    .prepare(q)
    .get(...args) as T | undefined
export const all = <T>(q: string, ...args: SQLInputValue[]) =>
  database()
    .prepare(q)
    .all(...args) as T[]
export const run = (q: string, ...args: SQLInputValue[]) =>
  database()
    .prepare(q)
    .run(...args)
export function atomic<T>(fn: () => T) {
  const db = database()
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
    for (const t of ["art", "cart", "views", "orders", "users"]) {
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
