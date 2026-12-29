import crypto from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SupabaseEnvResolution } from "./supabaseAdmin";

export type AdminEventType = "reward" | "event" | "announcement";

export interface AdminEventItem {
  id: string;
  title: string;
  description: string;
  type: AdminEventType;
  badge: string;
  rewardGold: number;
  rewardGems: number;
  active: boolean;
  startsAt: string | null;
  endsAt: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  claimsCount: number;
}

export interface AdminGrantLogEntry {
  id: string;
  playerId: string;
  playerName: string;
  playerEmail: string;
  goldAdded: number;
  gemsAdded: number;
  newGold: number;
  newGems: number;
  reason: string;
  grantedBy: string;
  createdAt: string;
}

const ADMIN_EVENTS_SETTINGS_KEY = "admin_events";
const ADMIN_GRANTS_SETTINGS_KEY = "admin_grant_logs";
const MAX_GRANT_LOGS = 120;
const MAX_EVENTS = 80;
const MAX_GOLD_GRANT = 1_000_000_000;
const MAX_GEMS_GRANT = 100_000_000;

// In-process locks to avoid concurrent double-claims or conflicting event updates
const activeClaimLocks = new Set<string>();
const activeGrantLocks = new Set<string>();

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== "string") return "";
  return raw.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, maxLen);
}

function sanitizeMultilineText(raw: unknown, maxLen: number): string {
  if (typeof raw !== "string") return "";
  return raw.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim().slice(0, maxLen);
}

function sanitizeSafeInt(raw: unknown, maxVal: number): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(maxVal, Math.floor(n)));
}

function normalizeIsoOrNull(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const ms = Date.parse(raw.trim());
  if (!Number.isFinite(ms)) return null;
  return new Date(ms).toISOString();
}

function normalizeEventType(raw: unknown): AdminEventType {
  if (raw === "reward" || raw === "event" || raw === "announcement") return raw;
  return "reward";
}

function normalizeEventId(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw.trim();
  if (!cleaned || cleaned.length > 80) return null;
  if (!/^[a-zA-Z0-9_-]+$/.test(cleaned)) return null;
  return cleaned;
}

function normalizePlayerId(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  if (!cleaned || cleaned.length > 128) return null;
  return cleaned;
}

function isEventCurrentlyActive(ev: AdminEventItem, nowMs = Date.now()): boolean {
  if (!ev.active) return false;
  if (ev.startsAt) {
    const startMs = Date.parse(ev.startsAt);
    if (Number.isFinite(startMs) && nowMs < startMs) return false;
  }
  if (ev.endsAt) {
    const endMs = Date.parse(ev.endsAt);
    if (Number.isFinite(endMs) && nowMs > endMs) return false;
  }
  return true;
}

function normalizeEventRecord(raw: any): AdminEventItem | null {
  if (!raw || typeof raw !== "object") return null;
  const id = normalizeEventId(raw.id);
  const title = sanitizeText(raw.title, 100);
  if (!id || !title) return null;
  const nowIso = new Date().toISOString();
  return {
    id,
    title,
    description: sanitizeMultilineText(raw.description, 500),
    type: normalizeEventType(raw.type),
    badge: sanitizeText(raw.badge, 32),
    rewardGold: sanitizeSafeInt(raw.rewardGold, MAX_GOLD_GRANT),
    rewardGems: sanitizeSafeInt(raw.rewardGems, MAX_GEMS_GRANT),
    active: raw.active !== false,
    startsAt: normalizeIsoOrNull(raw.startsAt),
    endsAt: normalizeIsoOrNull(raw.endsAt),
    createdAt: normalizeIsoOrNull(raw.createdAt) || nowIso,
    updatedAt: normalizeIsoOrNull(raw.updatedAt) || nowIso,
    createdBy: sanitizeText(raw.createdBy, 80) || "admin",
    claimsCount: sanitizeSafeInt(raw.claimsCount, 100_000_000),
  };
}

function formatArabicDateLabel(iso: string): string {
  try {
    return new Date(iso).toLocaleString("ar-SA", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

async function readAppSettingValue<T>(
  supabase: SupabaseClient,
  key: string,
  fallback: T
): Promise<{ ok: true; value: T } | { ok: false; status: number; error: string }> {
  const { data, error } = await supabase
    .from("app_settings")
    .select("value")
    .eq("key", key)
    .maybeSingle();

  if (error) {
    const msg = String(error.message || "");
    if (error.code === "42P01" || msg.includes("app_settings")) {
      return {
        ok: false,
        status: 503,
        error: "جدول app_settings غير مهيأ بعد في قاعدة البيانات Supabase. شغّل ملف supabase_schema.sql أولاً.",
      };
    }
    return {
      ok: false,
      status: 500,
      error: `تعذر قراءة الإعداد (${key}) من قاعدة البيانات: ${msg}`,
    };
  }

  if (!data || data.value === undefined || data.value === null) {
    return { ok: true, value: fallback };
  }
  return { ok: true, value: data.value as T };
}

async function writeAppSettingValue(
  supabase: SupabaseClient,
  key: string,
  value: unknown,
  _env?: SupabaseEnvResolution
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const { error } = await supabase.from("app_settings").upsert(
    {
      key,
      value,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "key" }
  );

  if (error) {
    const msg = String(error.message || "");
    if (error.code === "42P01" || msg.includes("app_settings")) {
      return {
        ok: false,
        status: 503,
        error: "جدول app_settings غير مهيأ بعد في Supabase. شغّل ملف supabase_schema.sql أولاً.",
      };
    }
    return {
      ok: false,
      status: 500,
      error: `تعذر حفظ البيانات (${key}) في Supabase: ${msg}`,
    };
  }

  return { ok: true };
}

export async function listAdminEvents(
  supabase: SupabaseClient
): Promise<{ ok: true; events: AdminEventItem[] } | { ok: false; status: number; error: string }> {
  const res = await readAppSettingValue<any>(supabase, ADMIN_EVENTS_SETTINGS_KEY, { events: [] });
  if (!res.ok) return res;

  const rawArr = Array.isArray(res.value)
    ? res.value
    : Array.isArray(res.value?.events)
      ? res.value.events
      : [];

  const events: AdminEventItem[] = [];
  for (const item of rawArr) {
    const normalized = normalizeEventRecord(item);
    if (normalized) events.push(normalized);
  }
  events.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  return { ok: true, events };
}

export async function listPublicActiveEvents(
  supabase: SupabaseClient
): Promise<{ ok: true; events: AdminEventItem[] } | { ok: false; status: number; error: string }> {
  const res = await listAdminEvents(supabase);
  if (!res.ok) return res;
  const nowMs = Date.now();
  const activeEvents = res.events
    .filter((ev) => isEventCurrentlyActive(ev, nowMs))
    .map((ev) => ({
      ...ev,
      createdBy: "الإدارة",
    }));
  return { ok: true, events: activeEvents };
}

export async function createAdminEvent(
  supabase: SupabaseClient,
  input: Record<string, any>,
  adminIdentity: string
): Promise<{ ok: true; event: AdminEventItem; events: AdminEventItem[] } | { ok: false; status: number; error: string }> {
  const title = sanitizeText(input?.title, 100);
  if (!title) {
    return { ok: false, status: 400, error: "عنوان الفعالية أو الجائزة مطلوب." };
  }

  const description = sanitizeMultilineText(input?.description, 500);
  const type = normalizeEventType(input?.type);
  const badge = sanitizeText(input?.badge, 32);
  const rewardGold = sanitizeSafeInt(input?.rewardGold, MAX_GOLD_GRANT);
  const rewardGems = sanitizeSafeInt(input?.rewardGems, MAX_GEMS_GRANT);
  const active = input?.active !== false;
  const startsAt = normalizeIsoOrNull(input?.startsAt);
  const endsAt = normalizeIsoOrNull(input?.endsAt);

  if (startsAt && endsAt && Date.parse(endsAt) < Date.parse(startsAt)) {
    return { ok: false, status: 400, error: "تاريخ انتهاء الفعالية يجب أن يكون بعد تاريخ البداية." };
  }

  if (type === "reward" && rewardGold <= 0 && rewardGems <= 0) {
    return { ok: false, status: 400, error: "يرجى تحديد مكافأة ذهب أو جواهر واحدة على الأقل للجائزة." };
  }

  const existingRes = await listAdminEvents(supabase);
  if (!existingRes.ok) return existingRes;

  const nowIso = new Date().toISOString();
  const newEvent: AdminEventItem = {
    id: `evt_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
    title,
    description,
    type,
    badge,
    rewardGold,
    rewardGems,
    active,
    startsAt,
    endsAt,
    createdAt: nowIso,
    updatedAt: nowIso,
    createdBy: sanitizeText(adminIdentity, 80) || "admin",
    claimsCount: 0,
  };

  const nextEvents = [newEvent, ...existingRes.events].slice(0, MAX_EVENTS);
  const saveRes = await writeAppSettingValue(supabase, ADMIN_EVENTS_SETTINGS_KEY, {
    events: nextEvents,
  });
  if (!saveRes.ok) return saveRes;

  return { ok: true, event: newEvent, events: nextEvents };
}

export async function updateAdminEvent(
  supabase: SupabaseClient,
  rawEventId: string,
  input: Record<string, any>
): Promise<{ ok: true; event: AdminEventItem; events: AdminEventItem[] } | { ok: false; status: number; error: string }> {
  const eventId = normalizeEventId(rawEventId);
  if (!eventId) {
    return { ok: false, status: 400, error: "معرّف الفعالية غير صالح." };
  }

  const existingRes = await listAdminEvents(supabase);
  if (!existingRes.ok) return existingRes;

  const idx = existingRes.events.findIndex((ev) => ev.id === eventId);
  if (idx === -1) {
    return { ok: false, status: 404, error: "لم يتم العثور على الفعالية المطلوبة." };
  }

  const current = existingRes.events[idx];
  const nextTitle = input?.title !== undefined ? sanitizeText(input.title, 100) : current.title;
  if (!nextTitle) {
    return { ok: false, status: 400, error: "عنوان الفعالية أو الجائزة مطلوب." };
  }

  const nextType = input?.type !== undefined ? normalizeEventType(input.type) : current.type;
  const nextGold =
    input?.rewardGold !== undefined ? sanitizeSafeInt(input.rewardGold, MAX_GOLD_GRANT) : current.rewardGold;
  const nextGems =
    input?.rewardGems !== undefined ? sanitizeSafeInt(input.rewardGems, MAX_GEMS_GRANT) : current.rewardGems;
  const nextStartsAt = input?.startsAt !== undefined ? normalizeIsoOrNull(input.startsAt) : current.startsAt;
  const nextEndsAt = input?.endsAt !== undefined ? normalizeIsoOrNull(input.endsAt) : current.endsAt;

  if (nextStartsAt && nextEndsAt && Date.parse(nextEndsAt) < Date.parse(nextStartsAt)) {
    return { ok: false, status: 400, error: "تاريخ الانتهاء يجب أن يكون بعد تاريخ البداية." };
  }

  if (nextType === "reward" && nextGold <= 0 && nextGems <= 0) {
    return { ok: false, status: 400, error: "يجب أن تتضمن الجائزة ذهباً أو جواهر." };
  }

  const updated: AdminEventItem = {
    ...current,
    title: nextTitle,
    description:
      input?.description !== undefined
        ? sanitizeMultilineText(input.description, 500)
        : current.description,
    type: nextType,
    badge: input?.badge !== undefined ? sanitizeText(input.badge, 32) : current.badge,
    rewardGold: nextGold,
    rewardGems: nextGems,
    active: input?.active !== undefined ? Boolean(input.active) : current.active,
    startsAt: nextStartsAt,
    endsAt: nextEndsAt,
    updatedAt: new Date().toISOString(),
  };

  const nextEvents = [...existingRes.events];
  nextEvents[idx] = updated;

  const saveRes = await writeAppSettingValue(supabase, ADMIN_EVENTS_SETTINGS_KEY, {
    events: nextEvents,
  });
  if (!saveRes.ok) return saveRes;

  return { ok: true, event: updated, events: nextEvents };
}

export async function deleteAdminEvent(
  supabase: SupabaseClient,
  rawEventId: string
): Promise<{ ok: true; events: AdminEventItem[] } | { ok: false; status: number; error: string }> {
  const eventId = normalizeEventId(rawEventId);
  if (!eventId) {
    return { ok: false, status: 400, error: "معرّف الفعالية غير صالح." };
  }

  const existingRes = await listAdminEvents(supabase);
  if (!existingRes.ok) return existingRes;

  const nextEvents = existingRes.events.filter((ev) => ev.id !== eventId);
  if (nextEvents.length === existingRes.events.length) {
    return { ok: false, status: 404, error: "لم يتم العثور على الفعالية المطلوبة." };
  }

  const saveRes = await writeAppSettingValue(supabase, ADMIN_EVENTS_SETTINGS_KEY, {
    events: nextEvents,
  });
  if (!saveRes.ok) return saveRes;

  return { ok: true, events: nextEvents };
}

export async function listAdminGrantLogs(
  supabase: SupabaseClient
): Promise<{ ok: true; logs: AdminGrantLogEntry[] } | { ok: false; status: number; error: string }> {
  const res = await readAppSettingValue<any>(supabase, ADMIN_GRANTS_SETTINGS_KEY, { logs: [] });
  if (!res.ok) return res;
  const rawArr = Array.isArray(res.value)
    ? res.value
    : Array.isArray(res.value?.logs)
      ? res.value.logs
      : [];
  const logs: AdminGrantLogEntry[] = rawArr
    .filter((x: any) => x && typeof x === "object" && typeof x.id === "string")
    .slice(0, MAX_GRANT_LOGS);
  return { ok: true, logs };
}

async function appendAdminGrantLog(supabase: SupabaseClient, entry: AdminGrantLogEntry): Promise<void> {
  const currentRes = await listAdminGrantLogs(supabase);
  const existing = currentRes.ok ? currentRes.logs : [];
  const nextLogs = [entry, ...existing].slice(0, MAX_GRANT_LOGS);
  await writeAppSettingValue(supabase, ADMIN_GRANTS_SETTINGS_KEY, { logs: nextLogs });
}

export async function grantResourcesToPlayer(
  supabase: SupabaseClient,
  params: {
    playerId: unknown;
    goldDelta: unknown;
    gemsDelta: unknown;
    reason?: unknown;
    grantedBy: string;
  }
): Promise<
  | {
      ok: true;
      grant: AdminGrantLogEntry;
      newGold: number;
      newGems: number;
    }
  | { ok: false; status: number; error: string }
> {
  const playerId = normalizePlayerId(params.playerId);
  if (!playerId) {
    return { ok: false, status: 400, error: "معرّف اللاعب غير صالح." };
  }

  const goldDelta = sanitizeSafeInt(params.goldDelta, MAX_GOLD_GRANT);
  const gemsDelta = sanitizeSafeInt(params.gemsDelta, MAX_GEMS_GRANT);
  if (goldDelta <= 0 && gemsDelta <= 0) {
    return { ok: false, status: 400, error: "أدخل كمية ذهب أو جواهر أكبر من صفر." };
  }

  const reason = sanitizeText(params.reason, 240) || "مكافأة من الإدارة";
  const lockKey = `grant:${playerId}`;
  if (activeGrantLocks.has(lockKey)) {
    return { ok: false, status: 409, error: "جاري إرسال هدية لهذا اللاعب حالياً، حاول بعد لحظة." };
  }

  activeGrantLocks.add(lockKey);
  try {
    const { data: row, error: readErr } = await supabase
      .from("users")
      .select("id, name, email, gold, gems, data")
      .eq("id", playerId)
      .maybeSingle();

    if (readErr) {
      return { ok: false, status: 500, error: `تعذر قراءة بيانات اللاعب: ${readErr.message}` };
    }
    if (!row) {
      return { ok: false, status: 404, error: "لم يتم العثور على لاعب بهذا المعرّف في قاعدة البيانات." };
    }

    const existingData: Record<string, any> =
      row.data && typeof row.data === "object" ? { ...(row.data as Record<string, any>) } : {};

    const currentGold =
      typeof existingData.gold === "number" && Number.isFinite(existingData.gold)
        ? Math.max(0, Math.round(existingData.gold))
        : Math.max(0, Math.round(Number(row.gold) || 0));

    const currentGems =
      typeof existingData.gems === "number" && Number.isFinite(existingData.gems)
        ? Math.max(0, Math.round(existingData.gems))
        : Math.max(0, Math.round(Number(row.gems) || 0));

    const nextGold = currentGold + goldDelta;
    const nextGems = currentGems + gemsDelta;
    const nowIso = new Date().toISOString();
    const grantId = `grd_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;

    const rewardSummaryParts: string[] = [];
    if (goldDelta > 0) rewardSummaryParts.push(`+${goldDelta.toLocaleString("en-US")} ذهب`);
    if (gemsDelta > 0) rewardSummaryParts.push(`+${gemsDelta.toLocaleString("en-US")} جوهرة`);

    const giftEntry = {
      id: grantId,
      senderName: "إدارة أسطول الظلام",
      senderAvatar: "👑",
      time: formatArabicDateLabel(nowIso),
      type: "chest",
      title: `هدية إدارية (${rewardSummaryParts.join(" · ")})`,
      description: reason,
      rewards: {
        ...(goldDelta > 0 ? { gold: goldDelta } : {}),
        ...(gemsDelta > 0 ? { gems: gemsDelta } : {}),
      },
      claimed: true,
    };

    const existingGifts = Array.isArray(existingData.supportGifts) ? existingData.supportGifts : [];
    existingData.gold = nextGold;
    existingData.gems = nextGems;
    existingData.supportGifts = [giftEntry, ...existingGifts].slice(0, 30);
    existingData.updatedAt = nowIso;

    const { error: writeErr } = await supabase
      .from("users")
      .update({
        gold: nextGold,
        gems: nextGems,
        data: existingData,
        updated_at: nowIso,
      })
      .eq("id", playerId);

    if (writeErr) {
      return { ok: false, status: 500, error: `تعذر تحديث رصيد اللاعب: ${writeErr.message}` };
    }

    const logEntry: AdminGrantLogEntry = {
      id: grantId,
      playerId,
      playerName: String(existingData.username || row.name || "قبطان بدون اسم").trim().slice(0, 120),
      playerEmail: String(row.email || existingData.email || "").trim().slice(0, 160),
      goldAdded: goldDelta,
      gemsAdded: gemsDelta,
      newGold: nextGold,
      newGems: nextGems,
      reason,
      grantedBy: sanitizeText(params.grantedBy, 80) || "admin",
      createdAt: nowIso,
    };

    try {
      await appendAdminGrantLog(supabase, logEntry);
    } catch {
      // Log failure should not rollback a successfully credited player gift
    }

    return { ok: true, grant: logEntry, newGold: nextGold, newGems: nextGems };
  } finally {
    activeGrantLocks.delete(lockKey);
  }
}

export async function claimEventRewardForPlayer(
  supabase: SupabaseClient,
  params: {
    userId: string;
    eventId: unknown;
  }
): Promise<
  | {
      ok: true;
      eventId: string;
      eventTitle: string;
      rewardGold: number;
      rewardGems: number;
      gold: number;
      gems: number;
      claimedEventIds: string[];
    }
  | { ok: false; status: number; error: string; code?: string }
> {
  const userId = normalizePlayerId(params.userId);
  const eventId = normalizeEventId(params.eventId);
  if (!userId || !eventId) {
    return { ok: false, status: 400, error: "بيانات الاستلام غير صالحة." };
  }

  const lockKey = `${userId}:${eventId}`;
  if (activeClaimLocks.has(lockKey)) {
    return { ok: false, status: 409, error: "جاري استلام الجائزة حالياً، يرجى الانتظار." };
  }

  activeClaimLocks.add(lockKey);
  try {
    const eventsRes = await listAdminEvents(supabase);
    if (!eventsRes.ok) return eventsRes;

    const eventIdx = eventsRes.events.findIndex((ev) => ev.id === eventId);
    if (eventIdx === -1) {
      return { ok: false, status: 404, error: "هذه الفعالية غير موجودة أو تم حذفها." };
    }

    const event = eventsRes.events[eventIdx];
    if (!isEventCurrentlyActive(event, Date.now())) {
      return { ok: false, status: 400, error: "هذه الفعالية متوقفة أو انتهت صلاحيتها." };
    }
    if (event.rewardGold <= 0 && event.rewardGems <= 0) {
      return { ok: false, status: 400, error: "هذه الفعالية لا تحتوي على جائزة قابلة للاستلام." };
    }

    const { data: row, error: readErr } = await supabase
      .from("users")
      .select("id, gold, gems, data")
      .eq("id", userId)
      .maybeSingle();

    if (readErr) {
      return { ok: false, status: 500, error: `تعذر قراءة بيانات الحساب: ${readErr.message}` };
    }
    if (!row) {
      return { ok: false, status: 404, code: "USER_DELETED", error: "تم حذف هذا الحساب من قاعدة البيانات." };
    }

    const existingData: Record<string, any> =
      row.data && typeof row.data === "object" ? { ...(row.data as Record<string, any>) } : {};

    const claimedIds: string[] = Array.isArray(existingData.claimedEventIds)
      ? existingData.claimedEventIds.filter((id: unknown): id is string => typeof id === "string")
      : [];

    if (claimedIds.includes(eventId)) {
      return {
        ok: false,
        status: 409,
        code: "ALREADY_CLAIMED",
        error: "لقد استلمت جائزة هذه الفعالية مسبقاً.",
      };
    }

    const currentGold =
      typeof existingData.gold === "number" && Number.isFinite(existingData.gold)
        ? Math.max(0, Math.round(existingData.gold))
        : Math.max(0, Math.round(Number(row.gold) || 0));

    const currentGems =
      typeof existingData.gems === "number" && Number.isFinite(existingData.gems)
        ? Math.max(0, Math.round(existingData.gems))
        : Math.max(0, Math.round(Number(row.gems) || 0));

    const nextGold = currentGold + event.rewardGold;
    const nextGems = currentGems + event.rewardGems;
    const nextClaimedIds = [...claimedIds, eventId].slice(-200);
    const nowIso = new Date().toISOString();

    const existingGifts = Array.isArray(existingData.supportGifts) ? existingData.supportGifts : [];
    const giftEntry = {
      id: `evtgift_${eventId}`,
      senderName: "فعاليات أسطول الظلام",
      senderAvatar: "🎁",
      time: formatArabicDateLabel(nowIso),
      type: "chest",
      title: `جائزة فعالية: ${event.title}`,
      description: event.description || "تم استلام مكافأة الفعالية بنجاح.",
      rewards: {
        ...(event.rewardGold > 0 ? { gold: event.rewardGold } : {}),
        ...(event.rewardGems > 0 ? { gems: event.rewardGems } : {}),
      },
      claimed: true,
    };

    existingData.gold = nextGold;
    existingData.gems = nextGems;
    existingData.claimedEventIds = nextClaimedIds;
    existingData.supportGifts = [giftEntry, ...existingGifts].slice(0, 30);
    existingData.updatedAt = nowIso;

    const { error: writeErr } = await supabase
      .from("users")
      .update({
        gold: nextGold,
        gems: nextGems,
        data: existingData,
        updated_at: nowIso,
      })
      .eq("id", userId);

    if (writeErr) {
      return { ok: false, status: 500, error: `تعذر إضافة الجائزة لحسابك: ${writeErr.message}` };
    }

    // Best-effort claims count increment
    try {
      const refreshedEvents = await listAdminEvents(supabase);
      if (refreshedEvents.ok) {
        const rIdx = refreshedEvents.events.findIndex((ev) => ev.id === eventId);
        if (rIdx !== -1) {
          const updatedList = [...refreshedEvents.events];
          updatedList[rIdx] = {
            ...updatedList[rIdx],
            claimsCount: (updatedList[rIdx].claimsCount || 0) + 1,
          };
          await writeAppSettingValue(supabase, ADMIN_EVENTS_SETTINGS_KEY, {
            events: updatedList,
          });
        }
      }
    } catch {
      // Non-critical stat counter failure
    }

    return {
      ok: true,
      eventId,
      eventTitle: event.title,
      rewardGold: event.rewardGold,
      rewardGems: event.rewardGems,
      gold: nextGold,
      gems: nextGems,
      claimedEventIds: nextClaimedIds,
    };
  } finally {
    activeClaimLocks.delete(lockKey);
  }
}
