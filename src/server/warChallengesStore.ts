import crypto from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

export type WarChallengeStatus = "open" | "prep" | "war" | "finished" | "cancelled";

export interface WarChallengeItem {
  id: string;
  status: WarChallengeStatus;
  note: string;
  challengerId: string;
  challengerName: string;
  challengerAvatar: string;
  opponentId: string | null;
  opponentName: string | null;
  opponentAvatar: string | null;
  createdAt: string;
  acceptedAt: string | null;
  prepEndsAt: string | null;
  warStartsAt: string | null;
  warEndsAt: string | null;
  finishedAt: string | null;
  restEndsAt: string | null;
  // Server-tracked balance snapshots (during war phase)
  challengerLastGems: number | null;
  opponentLastGems: number | null;
  challengerLastGold: number | null;
  opponentLastGold: number | null;
  // Verified consumed totals during war day
  challengerGemsSpent: number;
  opponentGemsSpent: number;
  challengerGoldSpent: number;
  opponentGoldSpent: number;
  totalGemsSpent: number;
  totalGoldSpent: number;
  // 50% of combined gems consumed during war day
  prizePoolGems: number;
  winnerId: string | null;
  winnerName: string | null;
  loserId: string | null;
  loserName: string | null;
  isDraw: boolean;
  prizeClaimedBy: string[];
  updatedAt: string;
}

const WAR_CHALLENGES_SETTINGS_KEY = "war_challenges";
const MAX_CHALLENGES_STORED = 80;
const PREP_DURATION_MS = 24 * 60 * 60 * 1000; // 1 day preparation
const WAR_DURATION_MS = 24 * 60 * 60 * 1000; // 1 day war
const COOLDOWN_DURATION_MS = 3 * 24 * 60 * 60 * 1000; // 3 days rest/cooldown
const PRIZE_SHARE_RATE = 0.5; // 50% of total consumed gems by both parties

// In-process locks to prevent concurrent double-claims or double-accepts
const activeWarLocks = new Set<string>();
const activeClaimLocks = new Set<string>();

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== "string") return "";
  return raw.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, maxLen);
}

function safeInt(raw: unknown): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.floor(n);
}

function isMissingTableError(error: any): boolean {
  const code = String(error?.code || "").toUpperCase();
  const msg = String(error?.message || "").toLowerCase();
  return code === "42P01" || code === "PGRST205" || msg.includes("does not exist") || msg.includes("schema cache");
}

function formatNum(n: number): string {
  return safeInt(n).toLocaleString("en-US");
}

async function readChallengesRaw(
  supabase: SupabaseClient
): Promise<{ ok: true; challenges: WarChallengeItem[] } | { ok: false; status: number; error: string }> {
  const { data, error } = await supabase
    .from("app_settings")
    .select("value")
    .eq("key", WAR_CHALLENGES_SETTINGS_KEY)
    .maybeSingle();

  if (error) {
    if (isMissingTableError(error)) {
      return {
        ok: false,
        status: 503,
        error: "جدول app_settings غير متاح في قاعدة البيانات.",
      };
    }
    return {
      ok: false,
      status: 500,
      error: `تعذر قراءة تحديات الحرب: ${error.message}`,
    };
  }

  const rawList = Array.isArray((data as any)?.value?.challenges)
    ? (data as any).value.challenges
    : [];
  const challenges: WarChallengeItem[] = rawList
    .filter((item: any) => item && typeof item === "object" && typeof item.id === "string")
    .slice(0, MAX_CHALLENGES_STORED);

  return { ok: true, challenges };
}

async function writeChallengesRaw(
  supabase: SupabaseClient,
  challenges: WarChallengeItem[]
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const trimmed = challenges.slice(0, MAX_CHALLENGES_STORED);
  const { error } = await supabase.from("app_settings").upsert(
    {
      key: WAR_CHALLENGES_SETTINGS_KEY,
      value: { challenges: trimmed },
      updated_at: new Date().toISOString(),
    },
    { onConflict: "key" }
  );

  if (error) {
    return {
      ok: false,
      status: 500,
      error: `تعذر حفظ تحديات الحرب: ${error.message}`,
    };
  }
  return { ok: true };
}

async function fetchUserProfileMini(
  supabase: SupabaseClient,
  userId: string
): Promise<{ id: string; name: string; avatar: string; gems: number; gold: number } | null> {
  const { data, error } = await supabase
    .from("users")
    .select("id, name, gold, gems, data")
    .eq("id", userId)
    .maybeSingle();

  if (error || !data) return null;
  const rowData = data.data && typeof data.data === "object" ? (data.data as Record<string, any>) : {};
  const gems = safeInt(data.gems ?? rowData.gems ?? 0);
  const gold = safeInt(data.gold ?? rowData.gold ?? 0);
  const name = sanitizeText(rowData.username || data.name || "قبطان", 60) || "قبطان";
  const avatar = sanitizeText(rowData.avatar || "⚔️", 120) || "⚔️";
  return { id: String(data.id), name, avatar, gems, gold };
}

async function postGlobalChatNotice(
  supabase: SupabaseClient,
  params: {
    userId: string;
    userName: string;
    userAvatar: string;
    message: string;
  }
): Promise<void> {
  try {
    const id = crypto.randomUUID ? crypto.randomUUID() : `wc_msg_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
    await supabase.from("chats").insert([
      {
        id,
        user_id: params.userId,
        user_name: sanitizeText(params.userName, 60) || "ساحة التحديات",
        user_avatar: sanitizeText(params.userAvatar, 120) || "⚔️",
        message: sanitizeText(params.message, 500),
        channel: "global",
        created_at: new Date().toISOString(),
      },
    ]);
  } catch {
    // Non-fatal if global chat announcement fails
  }
}

function computeParticipantCooldownEndMs(
  challenges: WarChallengeItem[],
  userId: string,
  nowMs: number
): number {
  let latestEnd = 0;
  for (const ch of challenges) {
    if (ch.status === "cancelled") continue;

    // Sender cannot send another challenge until 3 days after creating one
    if (ch.challengerId === userId) {
      const createdMs = Date.parse(ch.createdAt || "");
      if (Number.isFinite(createdMs)) {
        const end = createdMs + COOLDOWN_DURATION_MS;
        if (end > nowMs && end > latestEnd) latestEnd = end;
      }
    }

    // Both participants rest 3 days after a finished war
    if (ch.status === "finished" && (ch.challengerId === userId || ch.opponentId === userId)) {
      const restMs = ch.restEndsAt ? Date.parse(ch.restEndsAt) : NaN;
      if (Number.isFinite(restMs) && restMs > nowMs && restMs > latestEnd) {
        latestEnd = restMs;
      }
    }
  }
  return latestEnd;
}

function hasActiveWarOrChallenge(challenges: WarChallengeItem[], userId: string): WarChallengeItem | null {
  for (const ch of challenges) {
    if (ch.status === "open" || ch.status === "prep" || ch.status === "war") {
      if (ch.challengerId === userId || ch.opponentId === userId) return ch;
    }
  }
  return null;
}

function applyVerifiedSpendSnapshot(
  ch: WarChallengeItem,
  side: "challenger" | "opponent",
  currentGems: number,
  currentGold: number
): boolean {
  let changed = false;
  const lastGemsKey = side === "challenger" ? "challengerLastGems" : "opponentLastGems";
  const lastGoldKey = side === "challenger" ? "challengerLastGold" : "opponentLastGold";
  const spentGemsKey = side === "challenger" ? "challengerGemsSpent" : "opponentGemsSpent";
  const spentGoldKey = side === "challenger" ? "challengerGoldSpent" : "opponentGoldSpent";

  const prevGems = ch[lastGemsKey];
  if (prevGems === null || !Number.isFinite(prevGems)) {
    ch[lastGemsKey] = currentGems;
    changed = true;
  } else if (currentGems < prevGems) {
    ch[spentGemsKey] = safeInt(ch[spentGemsKey]) + (prevGems - currentGems);
    ch[lastGemsKey] = currentGems;
    changed = true;
  } else if (currentGems > prevGems) {
    // Balance went up (recharge / reward) — shift baseline up without negative spend
    ch[lastGemsKey] = currentGems;
    changed = true;
  }

  const prevGold = ch[lastGoldKey];
  if (prevGold === null || !Number.isFinite(prevGold)) {
    ch[lastGoldKey] = currentGold;
    changed = true;
  } else if (currentGold < prevGold) {
    ch[spentGoldKey] = safeInt(ch[spentGoldKey]) + (prevGold - currentGold);
    ch[lastGoldKey] = currentGold;
    changed = true;
  } else if (currentGold > prevGold) {
    ch[lastGoldKey] = currentGold;
    changed = true;
  }

  if (changed) {
    ch.totalGemsSpent = safeInt(ch.challengerGemsSpent) + safeInt(ch.opponentGemsSpent);
    ch.totalGoldSpent = safeInt(ch.challengerGoldSpent) + safeInt(ch.opponentGoldSpent);
    ch.prizePoolGems = Math.floor(ch.totalGemsSpent * PRIZE_SHARE_RATE);
    ch.updatedAt = new Date().toISOString();
  }
  return changed;
}

function sanitizePublicChallenge(ch: WarChallengeItem) {
  return {
    id: ch.id,
    status: ch.status,
    note: ch.note,
    challengerId: ch.challengerId,
    challengerName: ch.challengerName,
    challengerAvatar: ch.challengerAvatar,
    opponentId: ch.opponentId,
    opponentName: ch.opponentName,
    opponentAvatar: ch.opponentAvatar,
    createdAt: ch.createdAt,
    acceptedAt: ch.acceptedAt,
    prepEndsAt: ch.prepEndsAt,
    warStartsAt: ch.warStartsAt,
    warEndsAt: ch.warEndsAt,
    finishedAt: ch.finishedAt,
    restEndsAt: ch.restEndsAt,
    challengerGemsSpent: ch.challengerGemsSpent,
    opponentGemsSpent: ch.opponentGemsSpent,
    challengerGoldSpent: ch.challengerGoldSpent,
    opponentGoldSpent: ch.opponentGoldSpent,
    totalGemsSpent: ch.totalGemsSpent,
    totalGoldSpent: ch.totalGoldSpent,
    prizePoolGems: ch.prizePoolGems,
    winnerId: ch.winnerId,
    winnerName: ch.winnerName,
    loserId: ch.loserId,
    loserName: ch.loserName,
    isDraw: ch.isDraw,
    prizeClaimedBy: Array.isArray(ch.prizeClaimedBy) ? ch.prizeClaimedBy : [],
  };
}

/**
 * Advances challenge phases (`prep -> war -> finished`), tracks verified spend deltas
 * from real Supabase user balances during `war`, and announces transitions in General Chat.
 */
async function advanceWarChallenges(
  supabase: SupabaseClient,
  challenges: WarChallengeItem[],
  nowMs = Date.now()
): Promise<{ challenges: WarChallengeItem[]; dirty: boolean }> {
  let dirty = false;
  const notices: Array<{ userId: string; userName: string; userAvatar: string; message: string }> = [];

  for (const ch of challenges) {
    // 1. Transition PREP -> WAR
    if (ch.status === "prep" && ch.warStartsAt && nowMs >= Date.parse(ch.warStartsAt)) {
      const [cProf, oProf] = await Promise.all([
        fetchUserProfileMini(supabase, ch.challengerId),
        ch.opponentId ? fetchUserProfileMini(supabase, ch.opponentId) : Promise.resolve(null),
      ]);
      ch.status = "war";
      ch.challengerLastGems = cProf ? cProf.gems : 0;
      ch.challengerLastGold = cProf ? cProf.gold : 0;
      ch.opponentLastGems = oProf ? oProf.gems : 0;
      ch.opponentLastGold = oProf ? oProf.gold : 0;
      ch.updatedAt = new Date(nowMs).toISOString();
      dirty = true;

      notices.push({
        userId: "system_war_arena",
        userName: "⚔️ ساحة التحديات",
        userAvatar: "⚔️",
        message: `🔥 بدأت الحرب الآن بين ${ch.challengerName} و ${ch.opponentName || "الخصم"}! تستمر الحرب 24 ساعة — يُحتسب 50% من إجمالي الجواهر المستهلكة جائزةً للفائز!`,
      });
    }

    // 2. Refresh verified spend snapshots during WAR
    if (ch.status === "war" && ch.opponentId) {
      const [cProf, oProf] = await Promise.all([
        fetchUserProfileMini(supabase, ch.challengerId),
        fetchUserProfileMini(supabase, ch.opponentId),
      ]);
      if (cProf && applyVerifiedSpendSnapshot(ch, "challenger", cProf.gems, cProf.gold)) {
        dirty = true;
      }
      if (oProf && applyVerifiedSpendSnapshot(ch, "opponent", oProf.gems, oProf.gold)) {
        dirty = true;
      }

      // 3. Transition WAR -> FINISHED
      if (ch.warEndsAt && nowMs >= Date.parse(ch.warEndsAt)) {
        ch.status = "finished";
        ch.finishedAt = new Date(nowMs).toISOString();
        ch.restEndsAt = new Date(nowMs + COOLDOWN_DURATION_MS).toISOString();
        ch.totalGemsSpent = safeInt(ch.challengerGemsSpent) + safeInt(ch.opponentGemsSpent);
        ch.totalGoldSpent = safeInt(ch.challengerGoldSpent) + safeInt(ch.opponentGoldSpent);
        ch.prizePoolGems = Math.floor(ch.totalGemsSpent * PRIZE_SHARE_RATE);

        if (ch.challengerGemsSpent > ch.opponentGemsSpent) {
          ch.winnerId = ch.challengerId;
          ch.winnerName = ch.challengerName;
          ch.loserId = ch.opponentId;
          ch.loserName = ch.opponentName;
          ch.isDraw = false;
        } else if (ch.opponentGemsSpent > ch.challengerGemsSpent) {
          ch.winnerId = ch.opponentId;
          ch.winnerName = ch.opponentName;
          ch.loserId = ch.challengerId;
          ch.loserName = ch.challengerName;
          ch.isDraw = false;
        } else if (ch.challengerGoldSpent > ch.opponentGoldSpent) {
          ch.winnerId = ch.challengerId;
          ch.winnerName = ch.challengerName;
          ch.loserId = ch.opponentId;
          ch.loserName = ch.opponentName;
          ch.isDraw = false;
        } else if (ch.opponentGoldSpent > ch.challengerGoldSpent) {
          ch.winnerId = ch.opponentId;
          ch.winnerName = ch.opponentName;
          ch.loserId = ch.challengerId;
          ch.loserName = ch.challengerName;
          ch.isDraw = false;
        } else {
          ch.winnerId = null;
          ch.winnerName = null;
          ch.loserId = null;
          ch.loserName = null;
          ch.isDraw = true;
        }

        ch.updatedAt = new Date(nowMs).toISOString();
        dirty = true;

        if (ch.isDraw) {
          notices.push({
            userId: "system_war_arena",
            userName: "⚔️ ساحة التحديات",
            userAvatar: "⚖️",
            message: `⚖️ انتهت الحرب بين ${ch.challengerName} و ${ch.opponentName} بالتعادل! إجمالي المستهلك: ${formatNum(ch.totalGemsSpent)} جوهرة (جائزة 50% مقسّمة: ${formatNum(Math.floor(ch.prizePoolGems / 2))} جوهرة لكل طرف).`,
          });
        } else {
          notices.push({
            userId: "system_war_arena",
            userName: "⚔️ ساحة التحديات",
            userAvatar: "🏆",
            message: `🏆 انتهت الحرب! فاز ${ch.winnerName} وخسر ${ch.loserName} — إجمالي المستهلك: ${formatNum(ch.totalGemsSpent)} جوهرة، الجائزة: ${formatNum(ch.prizePoolGems)} جوهرة (50%)!`,
          });
        }
      }
    }
  }

  for (const notice of notices) {
    await postGlobalChatNotice(supabase, notice);
  }

  return { challenges, dirty };
}

export async function listWarChallenges(
  supabase: SupabaseClient,
  viewerUserId?: string
): Promise<
  | {
      ok: true;
      challenges: ReturnType<typeof sanitizePublicChallenge>[];
      myCooldownEndsAt: string | null;
      myActiveChallengeId: string | null;
    }
  | { ok: false; status: number; error: string }
> {
  const readRes = await readChallengesRaw(supabase);
  if (!readRes.ok) return readRes;

  const nowMs = Date.now();
  const { challenges, dirty } = await advanceWarChallenges(supabase, readRes.challenges, nowMs);
  if (dirty) {
    await writeChallengesRaw(supabase, challenges);
  }

  let myCooldownEndsAt: string | null = null;
  let myActiveChallengeId: string | null = null;
  if (viewerUserId) {
    const endMs = computeParticipantCooldownEndMs(challenges, viewerUserId, nowMs);
    if (endMs > nowMs) myCooldownEndsAt = new Date(endMs).toISOString();
    const active = hasActiveWarOrChallenge(challenges, viewerUserId);
    if (active) myActiveChallengeId = active.id;
  }

  return {
    ok: true,
    challenges: challenges.filter((c) => c.status !== "cancelled").map(sanitizePublicChallenge),
    myCooldownEndsAt,
    myActiveChallengeId,
  };
}

export async function createWarChallenge(
  supabase: SupabaseClient,
  params: { userId: string; note?: unknown }
): Promise<
  | { ok: true; challenge: ReturnType<typeof sanitizePublicChallenge>; myCooldownEndsAt: string }
  | { ok: false; status: number; error: string }
> {
  const lockKey = `wc_create:${params.userId}`;
  if (activeWarLocks.has(lockKey)) {
    return { ok: false, status: 409, error: "جاري إرسال التحدي بالفعل، انتظر لحظة." };
  }
  activeWarLocks.add(lockKey);

  try {
    const prof = await fetchUserProfileMini(supabase, params.userId);
    if (!prof) {
      return { ok: false, status: 404, error: "تعذر العثور على حسابك في قاعدة البيانات." };
    }

    const readRes = await readChallengesRaw(supabase);
    if (!readRes.ok) return readRes;

    const nowMs = Date.now();
    const { challenges } = await advanceWarChallenges(supabase, readRes.challenges, nowMs);

    const active = hasActiveWarOrChallenge(challenges, prof.id);
    if (active) {
      return {
        ok: false,
        status: 409,
        error: "لديك تحدٍ أو حرب قائمة حالياً! يجب إنهاء المباراة الحالية أولاً.",
      };
    }

    const cooldownEndMs = computeParticipantCooldownEndMs(challenges, prof.id, nowMs);
    if (cooldownEndMs > nowMs) {
      const remHours = Math.ceil((cooldownEndMs - nowMs) / (60 * 60 * 1000));
      const remDays = Math.floor(remHours / 24);
      const hrs = remHours % 24;
      const label = remDays > 0 ? `${remDays} يوم و ${hrs} ساعة` : `${remHours} ساعة`;
      return {
        ok: false,
        status: 429,
        error: `أنت في فترة استراحة التحدي! يمكنك إرسال تحدٍ جديد بعد ${label}.`,
      };
    }

    const note = sanitizeText(params.note, 140) || "من يجرؤ على مواجهتي في حرب 24 ساعة؟";
    const id = `wc_${nowMs}_${crypto.randomBytes(4).toString("hex")}`;
    const nowIso = new Date(nowMs).toISOString();

    const newChallenge: WarChallengeItem = {
      id,
      status: "open",
      note,
      challengerId: prof.id,
      challengerName: prof.name,
      challengerAvatar: prof.avatar,
      opponentId: null,
      opponentName: null,
      opponentAvatar: null,
      createdAt: nowIso,
      acceptedAt: null,
      prepEndsAt: null,
      warStartsAt: null,
      warEndsAt: null,
      finishedAt: null,
      restEndsAt: null,
      challengerLastGems: null,
      opponentLastGems: null,
      challengerLastGold: null,
      opponentLastGold: null,
      challengerGemsSpent: 0,
      opponentGemsSpent: 0,
      challengerGoldSpent: 0,
      opponentGoldSpent: 0,
      totalGemsSpent: 0,
      totalGoldSpent: 0,
      prizePoolGems: 0,
      winnerId: null,
      winnerName: null,
      loserId: null,
      loserName: null,
      isDraw: false,
      prizeClaimedBy: [],
      updatedAt: nowIso,
    };

    const nextChallenges = [newChallenge, ...challenges].slice(0, MAX_CHALLENGES_STORED);
    const saveRes = await writeChallengesRaw(supabase, nextChallenges);
    if (!saveRes.ok) return saveRes;

    await postGlobalChatNotice(supabase, {
      userId: prof.id,
      userName: prof.name,
      userAvatar: prof.avatar,
      message: `⚔️ تحدي حرب جديد في العام من ${prof.name}! «${note}» — يوم استعداد ثم يوم حرب (الجائزة 50% من إجمالي الجواهر المستهلكة). ادخل تبويب «المباريات» لقبول التحدي!`,
    });

    return {
      ok: true,
      challenge: sanitizePublicChallenge(newChallenge),
      myCooldownEndsAt: new Date(nowMs + COOLDOWN_DURATION_MS).toISOString(),
    };
  } finally {
    activeWarLocks.delete(lockKey);
  }
}

export async function acceptWarChallenge(
  supabase: SupabaseClient,
  params: { challengeId: string; userId: string }
): Promise<
  | { ok: true; challenge: ReturnType<typeof sanitizePublicChallenge> }
  | { ok: false; status: number; error: string }
> {
  const lockKey = `wc_accept:${params.challengeId}`;
  if (activeWarLocks.has(lockKey)) {
    return { ok: false, status: 409, error: "جاري قبول التحدي من لاعب آخر، أعد التحديث." };
  }
  activeWarLocks.add(lockKey);

  try {
    const prof = await fetchUserProfileMini(supabase, params.userId);
    if (!prof) {
      return { ok: false, status: 404, error: "تعذر العثور على حسابك في قاعدة البيانات." };
    }

    const readRes = await readChallengesRaw(supabase);
    if (!readRes.ok) return readRes;

    const nowMs = Date.now();
    const { challenges } = await advanceWarChallenges(supabase, readRes.challenges, nowMs);

    const target = challenges.find((c) => c.id === params.challengeId);
    if (!target || target.status !== "open") {
      return { ok: false, status: 404, error: "هذا التحدي لم يعد متاحاً للقبول." };
    }
    if (target.challengerId === prof.id) {
      return { ok: false, status: 400, error: "لا يمكنك قبول تحديك الخاص!" };
    }

    const active = hasActiveWarOrChallenge(challenges, prof.id);
    if (active) {
      return {
        ok: false,
        status: 409,
        error: "لديك تحدٍ أو حرب جارية حالياً، لا يمكنك دخول حرب ثانية.",
      };
    }

    const restEndMs = computeParticipantCooldownEndMs(
      challenges.filter((c) => c.status === "finished"),
      prof.id,
      nowMs
    );
    if (restEndMs > nowMs) {
      const remHours = Math.ceil((restEndMs - nowMs) / (60 * 60 * 1000));
      return {
        ok: false,
        status: 429,
        error: `أنت في فترة استراحة الحرب (${remHours} ساعة متبقية).`,
      };
    }

    const nowIso = new Date(nowMs).toISOString();
    const prepEndsAt = new Date(nowMs + PREP_DURATION_MS).toISOString();
    const warEndsAt = new Date(nowMs + PREP_DURATION_MS + WAR_DURATION_MS).toISOString();

    target.status = "prep";
    target.opponentId = prof.id;
    target.opponentName = prof.name;
    target.opponentAvatar = prof.avatar;
    target.acceptedAt = nowIso;
    target.prepEndsAt = prepEndsAt;
    target.warStartsAt = prepEndsAt;
    target.warEndsAt = warEndsAt;
    target.updatedAt = nowIso;

    const saveRes = await writeChallengesRaw(supabase, challenges);
    if (!saveRes.ok) return saveRes;

    await postGlobalChatNotice(supabase, {
      userId: "system_war_arena",
      userName: "⚔️ ساحة التحديات",
      userAvatar: "⚔️",
      message: `🤝 قبل ${prof.name} تحدي ${target.challengerName}! بدأ يوم الاستعداد (24 ساعة) ثم تبدأ الحرب الحقيقية لمدة 24 ساعة — تابعوا النتيجة في تبويب «المباريات»!`,
    });

    return { ok: true, challenge: sanitizePublicChallenge(target) };
  } finally {
    activeWarLocks.delete(lockKey);
  }
}

export async function cancelWarChallenge(
  supabase: SupabaseClient,
  params: { challengeId: string; userId: string }
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const readRes = await readChallengesRaw(supabase);
  if (!readRes.ok) return readRes;

  const target = readRes.challenges.find((c) => c.id === params.challengeId);
  if (!target) {
    return { ok: false, status: 404, error: "لم يتم العثور على التحدي." };
  }
  if (target.challengerId !== params.userId) {
    return { ok: false, status: 403, error: "فقط مرسل التحدي يمكنه إلغاؤه." };
  }
  if (target.status !== "open") {
    return { ok: false, status: 400, error: "لا يمكن إلغاء التحدي بعد قبوله من خصم." };
  }

  target.status = "cancelled";
  target.updatedAt = new Date().toISOString();
  const saveRes = await writeChallengesRaw(supabase, readRes.challenges);
  if (!saveRes.ok) return saveRes;

  return { ok: true };
}

export async function claimWarChallengePrize(
  supabase: SupabaseClient,
  params: { challengeId: string; userId: string }
): Promise<
  | { ok: true; prizeGems: number; newGems: number; challenge: ReturnType<typeof sanitizePublicChallenge> }
  | { ok: false; status: number; error: string }
> {
  const lockKey = `wc_claim:${params.challengeId}:${params.userId}`;
  if (activeClaimLocks.has(lockKey)) {
    return { ok: false, status: 409, error: "جاري استلام الجائزة حالياً، انتظر لحظة." };
  }
  activeClaimLocks.add(lockKey);

  try {
    const readRes = await readChallengesRaw(supabase);
    if (!readRes.ok) return readRes;

    const nowMs = Date.now();
    const { challenges } = await advanceWarChallenges(supabase, readRes.challenges, nowMs);

    const ch = challenges.find((c) => c.id === params.challengeId);
    if (!ch) {
      return { ok: false, status: 404, error: "لم يتم العثور على المباراة." };
    }
    if (ch.status !== "finished") {
      return { ok: false, status: 400, error: "لم تنتهِ الحرب بعد!" };
    }

    const isParticipant = ch.challengerId === params.userId || ch.opponentId === params.userId;
    if (!isParticipant) {
      return { ok: false, status: 403, error: "أنت لست طرفاً في هذه المباراة." };
    }

    if (!ch.isDraw && ch.winnerId !== params.userId) {
      return { ok: false, status: 403, error: "الجائزة مخصصة للفائز فقط!" };
    }

    const claimedList = Array.isArray(ch.prizeClaimedBy) ? ch.prizeClaimedBy : [];
    if (claimedList.includes(params.userId)) {
      return { ok: false, status: 409, error: "تم استلام جائزة هذه الحرب بالفعل!" };
    }

    const prizeGems = ch.isDraw
      ? Math.floor(safeInt(ch.prizePoolGems) / 2)
      : safeInt(ch.prizePoolGems);

    if (prizeGems <= 0) {
      return { ok: false, status: 400, error: "لم تُستهلك جواهر كافية في هذه الحرب لحساب جائزة." };
    }

    const { data: userRow, error: readErr } = await supabase
      .from("users")
      .select("id, gems, data")
      .eq("id", params.userId)
      .maybeSingle();

    if (readErr || !userRow) {
      return { ok: false, status: 404, error: "تعذر قراءة حسابك لإضافة الجائزة." };
    }

    const existingData: Record<string, any> =
      userRow.data && typeof userRow.data === "object" ? { ...(userRow.data as Record<string, any>) } : {};
    const curGems = safeInt(userRow.gems ?? existingData.gems ?? 0);
    const nextGems = curGems + prizeGems;

    const existingGifts = Array.isArray(existingData.supportGifts) ? existingData.supportGifts : [];
    const receipt = {
      id: `war_prize_${ch.id}_${params.userId}`,
      title: ch.isDraw ? "⚖️ جائزة تعادل حرب التحدي (50%)" : "🏆 جائزة الفوز في حرب التحدي (50%)",
      message: `تمت إضافة ${formatNum(prizeGems)} جوهرة من مجموع استهلاك الطرفين (${formatNum(ch.totalGemsSpent)} جوهرة).`,
      gems: prizeGems,
      gold: 0,
      claimed: true,
      createdAt: new Date(nowMs).toISOString(),
    };

    const nextData = {
      ...existingData,
      gems: nextGems,
      supportGifts: [receipt, ...existingGifts].slice(0, 30),
    };

    const { error: updateErr } = await supabase
      .from("users")
      .update({
        gems: nextGems,
        data: nextData,
        updated_at: new Date(nowMs).toISOString(),
      })
      .eq("id", params.userId);

    if (updateErr) {
      return { ok: false, status: 500, error: `تعذر إضافة الجائزة لحسابك: ${updateErr.message}` };
    }

    ch.prizeClaimedBy = [...claimedList, params.userId];
    ch.updatedAt = new Date(nowMs).toISOString();
    await writeChallengesRaw(supabase, challenges);

    return {
      ok: true,
      prizeGems,
      newGems: nextGems,
      challenge: sanitizePublicChallenge(ch),
    };
  } finally {
    activeClaimLocks.delete(lockKey);
  }
}
