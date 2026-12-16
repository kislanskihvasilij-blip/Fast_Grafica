import type { IncomingMessage, ServerResponse } from "node:http"
import app from "../server/app.ts"
export default function handle(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url || "/", "http://localhost")
  const route = url.searchParams.get("route")
  if (route && /^[-a-z0-9/]+$/i.test(route)) req.url = "/api/" + route
  return app(req, res)
}
