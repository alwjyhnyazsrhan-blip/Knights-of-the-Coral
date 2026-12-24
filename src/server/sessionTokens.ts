import crypto from "crypto";

const EPHEMERAL_FALLBACK_KEY = crypto.randomBytes(32).toString("hex");

function safeTimingEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf-8");
  const bufB = Buffer.from(b, "utf-8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function getAllowedAdminEmails(): Set<string> {
  const configured = (process.env.ADMIN_EMAILS || "").trim();
  if (!configured) {
    return new Set<string>();
  }
  const list = configured
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return new Set(list);
}

export function getConfiguredAdminSecret(): string {
  return (process.env.ADMIN_PANEL_SECRET || "").trim();
}

export function verifyAdminPasscodeInput(passcode: string): boolean {
  const configuredSecret = getConfiguredAdminSecret();
  if (!configuredSecret || !passcode) return false;
  return safeTimingEqual(passcode, configuredSecret);
}

function getAdminSessionSigningSecret(): string {
  const explicit = (process.env.SESSION_SECRET || "").trim();
  if (explicit) return explicit;
  const adminSecret = getConfiguredAdminSecret();
  if (adminSecret) {
    return crypto.createHmac("sha256", "deep9-admin-session-v1").update(adminSecret).digest("hex");
  }
  return EPHEMERAL_FALLBACK_KEY;
}

function getPlayerSessionSigningSecret(): string {
  const explicit = (process.env.SESSION_SECRET || "").trim();
  if (explicit) return explicit;
  const seed = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SERVICE_KEY ||
    process.env.ADMIN_PANEL_SECRET ||
    ""
  ).trim();
  if (seed) {
    return crypto.createHmac("sha256", "deep9-player-session-v1").update(seed).digest("hex");
  }
  return EPHEMERAL_FALLBACK_KEY;
}

function getOAuthStateSigningSecret(): string {
  const explicit = (process.env.SESSION_SECRET || "").trim();
  if (explicit) return explicit;
  const seed = (
    process.env.GOOGLE_CLIENT_SECRET ||
    process.env.CLIENT_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ""
  ).trim();
  if (seed) {
    return crypto.createHmac("sha256", "deep9-oauth-state-v1").update(seed).digest("hex");
  }
  return EPHEMERAL_FALLBACK_KEY;
}

export function issueOAuthStateToken(origin: string): string {
  const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes
  const nonce = crypto.randomBytes(16).toString("hex");
  const payload = Buffer.from(JSON.stringify({ n: nonce, o: origin, exp: expiresAt }), "utf-8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", getOAuthStateSigningSecret())
    .update(payload)
    .digest("base64url");
  return `st.${payload}.${sig}`;
}

export function verifyOAuthStateToken(state: string): { origin: string } | null {
  if (!state || typeof state !== "string" || !state.startsWith("st.")) return null;
  const parts = state.split(".");
  if (parts.length !== 3) return null;
  const [, payload, sig] = parts;
  if (!payload || !sig || payload.length > 1024) return null;

  const expectedSig = crypto
    .createHmac("sha256", getOAuthStateSigningSecret())
    .update(payload)
    .digest("base64url");
  if (!safeTimingEqual(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf-8"));
    if (!parsed || typeof parsed.o !== "string" || typeof parsed.exp !== "number") return null;
    if (Date.now() >= parsed.exp) return null;
    const url = new URL(parsed.o);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return { origin: url.origin };
  } catch {
    return null;
  }
}

export function issueAdminSessionToken(identity: string): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + 8 * 60 * 60 * 1000; // 8 hours
  const payload = Buffer.from(JSON.stringify({ sub: identity, exp: expiresAt }), "utf-8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", getAdminSessionSigningSecret())
    .update(payload)
    .digest("base64url");
  return { token: `adm.${payload}.${sig}`, expiresAt };
}

export function verifyAdminSessionToken(token: string): { identity: string } | null {
  if (!getConfiguredAdminSecret()) return null;
  if (!token.startsWith("adm.")) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [, payload, sig] = parts;
  if (!payload || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getAdminSessionSigningSecret())
    .update(payload)
    .digest("base64url");
  if (!safeTimingEqual(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf-8"));
    if (!parsed || typeof parsed.sub !== "string" || typeof parsed.exp !== "number") return null;
    if (Date.now() >= parsed.exp) return null;
    return { identity: parsed.sub };
  } catch {
    return null;
  }
}

export interface PlayerTokenPayload {
  uid: string;
  email: string;
  name: string;
  exp: number;
}

export function issuePlayerSessionToken(input: {
  uid: string;
  email: string;
  name: string;
}): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + 24 * 60 * 60 * 1000; // 24 hours
  const payloadObj: PlayerTokenPayload = {
    uid: input.uid,
    email: input.email,
    name: input.name,
    exp: expiresAt,
  };
  const payload = Buffer.from(JSON.stringify(payloadObj), "utf-8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getPlayerSessionSigningSecret())
    .update(payload)
    .digest("base64url");
  return { token: `usr.${payload}.${sig}`, expiresAt };
}

export function verifyPlayerSessionToken(token: string): PlayerTokenPayload | null {
  if (!token.startsWith("usr.")) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [, payload, sig] = parts;
  if (!payload || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getPlayerSessionSigningSecret())
    .update(payload)
    .digest("base64url");
  if (!safeTimingEqual(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf-8"));
    if (!parsed || typeof parsed.uid !== "string" || !parsed.uid.trim() || typeof parsed.exp !== "number") {
      return null;
    }
    if (Date.now() >= parsed.exp) return null;
    return {
      uid: parsed.uid.trim(),
      email: typeof parsed.email === "string" ? parsed.email : "",
      name: typeof parsed.name === "string" ? parsed.name : "",
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}
