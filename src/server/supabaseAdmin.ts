import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export interface SupabaseEnvResolution {
  url: string;
  key: string;
  keyType: "service_role" | "anon" | "none";
  missingVars: string[];
}

export function resolveServerSupabaseEnv(): SupabaseEnvResolution {
  const url = (
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ""
  ).trim();

  const serviceRoleKey = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SERVICE_KEY ||
    ""
  ).trim();

  const anonKey = (
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    ""
  ).trim();

  const key = serviceRoleKey || anonKey;
  const keyType: "service_role" | "anon" | "none" = serviceRoleKey
    ? "service_role"
    : anonKey
      ? "anon"
      : "none";

  const missingVars: string[] = [];
  if (!url) {
    missingVars.push("SUPABASE_URL (أو VITE_SUPABASE_URL)");
  }
  if (!key) {
    missingVars.push("SUPABASE_SERVICE_ROLE_KEY (أو VITE_SUPABASE_ANON_KEY)");
  }

  return { url, key, keyType, missingVars };
}

let cachedSignature = "";
let cachedClient: SupabaseClient | null = null;

export function getServerSupabaseClient():
  | { ok: true; client: SupabaseClient; env: SupabaseEnvResolution }
  | { ok: false; error: string; env: SupabaseEnvResolution } {
  const env = resolveServerSupabaseEnv();
  if (!env.url || !env.key) {
    return {
      ok: false,
      env,
      error: `إعدادات الاتصال بقاعدة بيانات Supabase غير مكتملة على الخادم. المتغيرات الناقصة: ${env.missingVars.join(" و ")}.`,
    };
  }

  if (!/^https?:\/\//i.test(env.url)) {
    return {
      ok: false,
      env,
      error: "قيمة SUPABASE_URL / VITE_SUPABASE_URL غير صالحة (يجب أن تبدأ بـ https://).",
    };
  }

  const signature = `${env.url}::${env.keyType}::${env.key.slice(0, 12)}`;
  if (!cachedClient || cachedSignature !== signature) {
    cachedClient = createClient(env.url, env.key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    cachedSignature = signature;
  }

  return { ok: true, client: cachedClient, env };
}
