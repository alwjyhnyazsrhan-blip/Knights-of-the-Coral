import type express from "express";

interface BucketEntry {
  count: number;
  resetAt: number;
}

const MAX_STORE_ENTRIES = 10_000;

export interface RateLimitOptions {
  windowMs: number;
  max: number;
  message: string;
  keyPrefix: string;
  keyGenerator?: (req: express.Request) => string;
}

export function getClientIp(req: express.Request): string {
  const xff = req.headers["x-forwarded-for"];
  if (typeof xff === "string" && xff.trim()) {
    const first = xff.split(",")[0]?.trim() || "";
    if (first && first.length <= 64 && /^[a-fA-F0-9:.]+$/.test(first)) {
      return first;
    }
  }
  const realIp = req.headers["x-real-ip"];
  if (typeof realIp === "string" && realIp.trim() && realIp.trim().length <= 64) {
    const cleaned = realIp.trim();
    if (/^[a-fA-F0-9:.]+$/.test(cleaned)) {
      return cleaned;
    }
  }
  return String(req.socket?.remoteAddress || req.ip || "unknown").slice(0, 64);
}

export function createRateLimiter(options: RateLimitOptions): express.RequestHandler {
  const store = new Map<string, BucketEntry>();
  let lastPruneAt = Date.now();

  const pruneIfNeeded = (now: number) => {
    if (now - lastPruneAt < 60_000 && store.size < MAX_STORE_ENTRIES) {
      return;
    }
    lastPruneAt = now;
    for (const [k, entry] of store.entries()) {
      if (now >= entry.resetAt) {
        store.delete(k);
      }
    }
    // Bound memory usage if flooded by many distinct keys
    if (store.size >= MAX_STORE_ENTRIES) {
      let toDrop = Math.floor(MAX_STORE_ENTRIES * 0.25);
      for (const k of store.keys()) {
        store.delete(k);
        toDrop -= 1;
        if (toDrop <= 0) break;
      }
    }
  };

  return (req, res, next) => {
    const now = Date.now();
    pruneIfNeeded(now);

    const rawKey = options.keyGenerator ? options.keyGenerator(req) : getClientIp(req);
    const key = `${options.keyPrefix}:${String(rawKey || "unknown").slice(0, 128)}`;
    const existing = store.get(key);

    if (!existing || now >= existing.resetAt) {
      store.set(key, { count: 1, resetAt: now + options.windowMs });
      res.setHeader("X-RateLimit-Limit", String(options.max));
      res.setHeader("X-RateLimit-Remaining", String(Math.max(0, options.max - 1)));
      return next();
    }

    existing.count += 1;
    const remaining = Math.max(0, options.max - existing.count);
    res.setHeader("X-RateLimit-Limit", String(options.max));
    res.setHeader("X-RateLimit-Remaining", String(remaining));

    if (existing.count > options.max) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader("Retry-After", String(retryAfterSec));
      return res.status(429).json({
        success: false,
        code: "RATE_LIMITED",
        error: options.message,
        retryAfterSeconds: retryAfterSec,
      });
    }

    return next();
  };
}
