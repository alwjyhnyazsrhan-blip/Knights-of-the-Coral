import type { IncomingMessage, ServerResponse } from "http";
import { createApiApp } from "./createApp";

const app = createApiApp();

export default function handler(
  req: IncomingMessage & { url?: string },
  res: ServerResponse
) {
  const rawUrl = req.url || "/";
  const parsed = new URL(rawUrl, "http://localhost");
  const rewrittenPath = parsed.searchParams.get("__path");

  if (rewrittenPath !== null) {
    parsed.searchParams.delete("__path");
    const cleanSubpath = rewrittenPath.replace(/^\/+/, "");
    const search = parsed.searchParams.toString();
    req.url = `/api/${cleanSubpath}${search ? `?${search}` : ""}`;
  } else if (!parsed.pathname.startsWith("/api/") && parsed.pathname !== "/api") {
    const cleanPathname = parsed.pathname.startsWith("/") ? parsed.pathname : `/${parsed.pathname}`;
    req.url = `/api${cleanPathname}${parsed.search}`;
  }

  return app(req as any, res as any);
}
