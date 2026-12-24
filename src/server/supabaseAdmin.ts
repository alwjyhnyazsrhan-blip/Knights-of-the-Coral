import crypto from "crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type SupabaseKeyFormat =
  | "jwt_3_parts"
  | "jwt_malformed"
  | "sb_secret"
  | "sb_publishable"
  | "other"
  | "empty";

export interface SupabaseEnvResolution {
  url: string;
  urlSource: "SUPABASE_URL" | "VITE_SUPABASE_URL" | "NEXT_PUBLIC_SUPABASE_URL" | "none";
  key: string;
  keyType: "service_role" | "anon" | "none";
  keySource:
    | "SUPABASE_SERVICE_ROLE_KEY"
    | "SUPABASE_SERVICE_KEY"
    | "SUPABASE_ANON_KEY"
    | "VITE_SUPABASE_ANON_KEY"
    | "NEXT_PUBLIC_SUPABASE_ANON_KEY"
    | "none";
  hasServiceRoleKey: boolean;
  hasAnonKey: boolean;
  hasOuterWhitespace: boolean;
  hasInternalWhitespace: boolean;
  hasWrappingQuotes: boolean;
  keyFormat: SupabaseKeyFormat;
  keyLength: number;
  urlHost: string;
  missingVars: string[];
}

export interface SafeSupabaseDiagnostics {
  urlHost: string;
  urlSource: SupabaseEnvResolution["urlSource"];
  keyType: SupabaseEnvResolution["keyType"];
  keySource: SupabaseEnvResolution["keySource"];
  keyFormat: SupabaseKeyFormat;
  keyLength: number;
  hasServiceRoleKey: boolean;
  hasAnonKey: boolean;
  hasOuterWhitespace: boolean;
  hasInternalWhitespace: boolean;
  hasWrappingQuotes: boolean;
}

function pickFirstNonEmptyEnv<T extends string>(
  candidates: readonly { name: T; raw: string | undefined }[]
): { name: T | "none"; raw: string; value: string } {
  for (const item of candidates) {
    if (typeof item.raw === "string" && item.raw.trim().length > 0) {
      return {
        name: item.name,
        raw: item.raw,
        value: item.raw.trim(),
      };
    }
  }
  return { name: "none", raw: "", value: "" };
}

function detectKeyFormat(key: string): SupabaseKeyFormat {
  if (!key) return "empty";
  if (key.startsWith("sb_secret_")) return "sb_secret";
  if (key.startsWith("sb_publishable_")) return "sb_publishable";
  if (key.startsWith("eyJ")) {
    return key.split(".").length === 3 ? "jwt_3_parts" : "jwt_malformed";
  }
  return "other";
}

function extractUrlHost(url: string): string {
  if (!url) return "missing";
  try {
    return new URL(url).host || "invalid";
  } catch {
    return "invalid";
  }
}

export function resolveServerSupabaseEnv(): SupabaseEnvResolution {
  const pickedUrl = pickFirstNonEmptyEnv([
    { name: "SUPABASE_URL", raw: process.env.SUPABASE_URL },
    { name: "VITE_SUPABASE_URL", raw: process.env.VITE_SUPABASE_URL },
    { name: "NEXT_PUBLIC_SUPABASE_URL", raw: process.env.NEXT_PUBLIC_SUPABASE_URL },
  ] as const);

  const pickedService = pickFirstNonEmptyEnv([
    { name: "SUPABASE_SERVICE_ROLE_KEY", raw: process.env.SUPABASE_SERVICE_ROLE_KEY },
    { name: "SUPABASE_SERVICE_KEY", raw: process.env.SUPABASE_SERVICE_KEY },
  ] as const);

  const pickedAnon = pickFirstNonEmptyEnv([
    { name: "SUPABASE_ANON_KEY", raw: process.env.SUPABASE_ANON_KEY },
    { name: "VITE_SUPABASE_ANON_KEY", raw: process.env.VITE_SUPABASE_ANON_KEY },
    { name: "NEXT_PUBLIC_SUPABASE_ANON_KEY", raw: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY },
  ] as const);

  const hasServiceRoleKey = Boolean(pickedService.value);
  const hasAnonKey = Boolean(pickedAnon.value);
  const selectedKey = hasServiceRoleKey ? pickedService : pickedAnon;

  const url = pickedUrl.value;
  const key = selectedKey.value;
  const keyType: "service_role" | "anon" | "none" = hasServiceRoleKey
    ? "service_role"
    : hasAnonKey
      ? "anon"
      : "none";

  const missingVars: string[] = [];
  if (!url) {
    missingVars.push("SUPABASE_URL (أو VITE_SUPABASE_URL)");
  }
  if (!hasServiceRoleKey) {
    missingVars.push("SUPABASE_SERVICE_ROLE_KEY");
  }

  return {
    url,
    urlSource: pickedUrl.name,
    key,
    keyType,
    keySource: selectedKey.name,
    hasServiceRoleKey,
    hasAnonKey,
    hasOuterWhitespace: selectedKey.raw !== selectedKey.value || pickedUrl.raw !== pickedUrl.value,
    hasInternalWhitespace: /\s/.test(key),
    hasWrappingQuotes: /^["']|["']$/.test(key) || /^["']|["']$/.test(url),
    keyFormat: detectKeyFormat(key),
    keyLength: key.length,
    urlHost: extractUrlHost(url),
    missingVars,
  };
}

export function getSafeSupabaseDiagnostics(env: SupabaseEnvResolution): SafeSupabaseDiagnostics {
  return {
    urlHost: env.urlHost,
    urlSource: env.urlSource,
    keyType: env.keyType,
    keySource: env.keySource,
    keyFormat: env.keyFormat,
    keyLength: env.keyLength,
    hasServiceRoleKey: env.hasServiceRoleKey,
    hasAnonKey: env.hasAnonKey,
    hasOuterWhitespace: env.hasOuterWhitespace,
    hasInternalWhitespace: env.hasInternalWhitespace,
    hasWrappingQuotes: env.hasWrappingQuotes,
  };
}

let cachedSignature = "";
let cachedClient: SupabaseClient | null = null;

export function getServerSupabaseClient():
  | { ok: true; client: SupabaseClient; env: SupabaseEnvResolution }
  | { ok: false; error: string; reasonCode: "SUPABASE_URL_MISSING" | "SERVICE_ROLE_KEY_MISSING" | "INVALID_SUPABASE_URL"; hint: string; env: SupabaseEnvResolution } {
  const env = resolveServerSupabaseEnv();
  if (!env.url) {
    return {
      ok: false,
      env,
      reasonCode: "SUPABASE_URL_MISSING",
      error: "متغير SUPABASE_URL غير مضبوط في بيئة الخادم، لذلك تعذر الاتصال بقاعدة البيانات.",
      hint: `أضف SUPABASE_URL (أو VITE_SUPABASE_URL) في متغيرات بيئة الخادم ثم أعد المحاولة.`,
    };
  }

  if (!env.key) {
    return {
      ok: false,
      env,
      reasonCode: "SERVICE_ROLE_KEY_MISSING",
      error: "مفتاح الخدمة SUPABASE_SERVICE_ROLE_KEY غير مضبوط في بيئة الخادم (ولا يوجد مفتاح احتياطي صالح).",
      hint: "أضف SUPABASE_SERVICE_ROLE_KEY من لوحة تحكم Supabase (Project Settings -> API) في متغيرات بيئة الخادم ثم أعد المحاولة.",
    };
  }

  if (!/^https?:\/\//i.test(env.url)) {
    return {
      ok: false,
      env,
      reasonCode: "INVALID_SUPABASE_URL",
      error: "قيمة SUPABASE_URL / VITE_SUPABASE_URL غير صالحة (يجب أن تبدأ بـ https:// بدون علامات تنصيص).",
      hint: "تحقق من صيغة SUPABASE_URL في بيئة الخادم.",
    };
  }

  const keyDigest = crypto.createHash("sha256").update(env.key).digest("hex").slice(0, 16);
  const signature = `${env.url}::${env.keyType}::${keyDigest}`;
  if (!cachedClient || cachedSignature !== signature) {
    cachedClient = createClient(env.url, env.key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    cachedSignature = signature;
  }

  return { ok: true, client: cachedClient, env };
}
