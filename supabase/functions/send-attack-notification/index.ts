// Supabase Edge Function: send-attack-notification
// Pure Supabase + Standard Web Push (VAPID) via npm:web-push — Zero Firebase dependencies.
// Triggered by a Supabase Database Webhook on `public.harbor_events` (INSERT)
// OR via direct `supabase.functions.invoke('send-attack-notification', ...)`.

import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const ACTIVE_WINDOW_MS = 60 * 1000; // 60 seconds: skip push if defender is currently active in-game
const COOLDOWN_MS = 3 * 60 * 1000; // 3 minutes cooldown per attacker + event type

const NOTIFIABLE_ATTACK_TYPES = new Set([
  "ROCKET_SMALL",
  "ROCKET_MEDIUM",
  "ROCKET_LARGE",
  "ATOMIC_BOMB",
  "AD_BOMB",
  "STEAL",
  "LOOT",
  "DISABLE_DEFENSE",
  "MONSTER_TRIBE_ATTACK",
]);

interface NormalizedAttackEvent {
  eventId: string;
  eventType: string;
  attackerId: string;
  attackerName: string;
  targetId: string;
  payload: Record<string, unknown>;
}

interface WebPushSubscriptionObject {
  endpoint: string;
  expirationTime?: number | null;
  keys: {
    p256dh: string;
    auth: string;
  };
}

function buildCorsHeaders(req: Request): Record<string, string> {
  const configuredOrigin = (Deno.env.get("ALLOWED_ORIGIN") || "").trim();
  const reqOrigin = req.headers.get("origin") || "";
  const allowOrigin = configuredOrigin || reqOrigin || "*";

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type, x-webhook-secret",
    "Vary": "Origin",
  };
}

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  corsHeaders: Record<string, string>
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json; charset=utf-8",
    },
  });
}

function isValidPushEndpoint(endpoint: unknown): endpoint is string {
  if (typeof endpoint !== "string" || endpoint.length < 16 || endpoint.length > 2048) {
    return false;
  }
  try {
    const parsed = new URL(endpoint);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1" ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      host.startsWith("169.254.") ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function parsePushSubscription(raw: unknown): WebPushSubscriptionObject | null {
  if (!raw) return null;
  let obj: unknown = raw;
  if (typeof raw === "string") {
    try {
      obj = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!obj || typeof obj !== "object") return null;
  const sub = obj as Record<string, unknown>;
  const keys = sub.keys as Record<string, unknown> | undefined;
  if (
    !isValidPushEndpoint(sub.endpoint) ||
    !keys ||
    typeof keys.p256dh !== "string" ||
    !keys.p256dh.trim() ||
    typeof keys.auth !== "string" ||
    !keys.auth.trim()
  ) {
    return null;
  }
  return {
    endpoint: sub.endpoint,
    expirationTime: typeof sub.expirationTime === "number" ? sub.expirationTime : null,
    keys: {
      p256dh: keys.p256dh,
      auth: keys.auth,
    },
  };
}

function normalizeIncomingPayload(body: Record<string, unknown>): NormalizedAttackEvent | null {
  // Format 1: Supabase Database Webhook payload on `harbor_events` INSERT
  if (body.record && typeof body.record === "object") {
    const record = body.record as Record<string, unknown>;
    const rowData =
      record.data && typeof record.data === "object"
        ? (record.data as Record<string, unknown>)
        : {};
    const nestedPayload =
      rowData.payload && typeof rowData.payload === "object"
        ? (rowData.payload as Record<string, unknown>)
        : {};

    const eventType = String(record.type || rowData.type || "").trim();
    const targetId = String(record.target_id || rowData.defenderId || "").trim();
    const attackerId = String(record.attacker_id || rowData.attackerId || "").trim();
    const attackerName = String(
      rowData.attackerName || nestedPayload.attackerName || "قبطان معادٍ"
    ).trim();

    if (!eventType || !targetId) return null;
    return {
      eventId: String(record.id || "").trim(),
      eventType,
      attackerId,
      attackerName,
      targetId,
      payload: nestedPayload,
    };
  }

  // Format 2: Direct `supabase.functions.invoke('send-attack-notification', ...)` payload
  const eventType = String(body.type || body.eventType || "").trim();
  const targetId = String(body.targetId || body.target_id || body.defenderId || "").trim();
  const attackerId = String(body.attackerId || body.attacker_id || "").trim();
  const attackerName = String(body.attackerName || "قبطان معادٍ").trim();
  const payload =
    body.payload && typeof body.payload === "object"
      ? (body.payload as Record<string, unknown>)
      : {};

  if (!eventType || !targetId) return null;
  return {
    eventId: String(body.eventId || body.id || "").trim(),
    eventType,
    attackerId,
    attackerName,
    targetId,
    payload,
  };
}

function buildArabicAttackMessage(ev: NormalizedAttackEvent): {
  title: string;
  body: string;
  tag: string;
} {
  const cleanName = (ev.attackerName || "").replace(/^@+/, "").trim();
  const bodyLine = cleanName ? `من ${cleanName}` : "من فرسان المرجان";

  switch (ev.eventType) {
    case "ATOMIC_BOMB":
      return {
        title: "قام أحدهم بمهاجمة سفينتك",
        body: bodyLine,
        tag: `kod-bomb-${ev.attackerId || "sys"}`,
      };
    case "AD_BOMB":
      return {
        title: "قام أحدهم بمهاجمة سفينتك",
        body: bodyLine,
        tag: `kod-adbomb-${ev.attackerId || "sys"}`,
      };
    case "ROCKET_LARGE":
    case "ROCKET_MEDIUM":
    case "ROCKET_SMALL":
      return {
        title: "قام أحدهم بمهاجمة سفينتك",
        body: bodyLine,
        tag: `kod-rocket-${ev.attackerId || "sys"}`,
      };
    case "STEAL":
    case "LOOT":
      return {
        title: "قام أحدهم بسرقة مينائك",
        body: bodyLine,
        tag: `kod-steal-${ev.attackerId || "sys"}`,
      };
    case "DISABLE_DEFENSE":
      return {
        title: "تم تعطيل دفاعات مينائك",
        body: bodyLine,
        tag: `kod-disable-${ev.attackerId || "sys"}`,
      };
    case "MONSTER_TRIBE_ATTACK":
      return {
        title: "وحش القبيلة هاجم سفينتك",
        body: "من فرسان المرجان",
        tag: "kod-monster-attack",
      };
    default:
      return {
        title: "قام أحدهم بمهاجمة سفينتك",
        body: bodyLine,
        tag: `kod-attack-${ev.attackerId || "sys"}`,
      };
  }
}

function resolveLastActiveMs(userRow: Record<string, unknown>): number {
  const colIso = userRow.last_active_at;
  let colMs = 0;
  if (typeof colIso === "string" && colIso) {
    const parsed = Date.parse(colIso);
    if (Number.isFinite(parsed)) colMs = parsed;
  }

  const userData =
    userRow.data && typeof userRow.data === "object"
      ? (userRow.data as Record<string, unknown>)
      : {};
  const dataMs =
    typeof userData.lastActiveTime === "number" && Number.isFinite(userData.lastActiveTime)
      ? userData.lastActiveTime
      : 0;

  return Math.max(colMs, dataMs);
}

Deno.serve(async (req: Request) => {
  const corsHeaders = buildCorsHeaders(req);

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ sent: false, error: "Method not allowed" }, 405, corsHeaders);
  }

  // Optional webhook secret check when configured
  const expectedWebhookSecret = (Deno.env.get("WEBHOOK_SECRET") || "").trim();
  const receivedWebhookSecret = (req.headers.get("x-webhook-secret") || "").trim();
  const hasAuthHeader = Boolean(req.headers.get("authorization") || req.headers.get("apikey"));
  if (expectedWebhookSecret && !hasAuthHeader && receivedWebhookSecret !== expectedWebhookSecret) {
    return jsonResponse({ sent: false, error: "Unauthorized webhook request" }, 401, corsHeaders);
  }

  const supabaseUrl = (Deno.env.get("SUPABASE_URL") || "").trim();
  const serviceRoleKey = (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "").trim();
  const vapidPublicKey = (Deno.env.get("VAPID_PUBLIC_KEY") || "").trim();
  const vapidPrivateKey = (Deno.env.get("VAPID_PRIVATE_KEY") || "").trim();
  const vapidSubject = (
    Deno.env.get("VAPID_SUBJECT") || "mailto:admin@kingsofthedeep.com"
  ).trim();

  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse(
      { sent: false, error: "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY" },
      500,
      corsHeaders
    );
  }

  if (!vapidPublicKey || !vapidPrivateKey) {
    return jsonResponse(
      { sent: false, error: "Missing VAPID_PUBLIC_KEY or VAPID_PRIVATE_KEY secrets" },
      500,
      corsHeaders
    );
  }

  let rawBody: Record<string, unknown>;
  try {
    rawBody = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ sent: false, error: "Invalid JSON payload" }, 400, corsHeaders);
  }

  const attackEvent = normalizeIncomingPayload(rawBody);
  if (!attackEvent) {
    return jsonResponse({ sent: false, skipped: true, reason: "invalid_event" }, 200, corsHeaders);
  }

  if (!NOTIFIABLE_ATTACK_TYPES.has(attackEvent.eventType)) {
    return jsonResponse(
      { sent: false, skipped: true, reason: "non_attack_event" },
      200,
      corsHeaders
    );
  }

  if (attackEvent.attackerId && attackEvent.attackerId === attackEvent.targetId) {
    return jsonResponse({ sent: false, skipped: true, reason: "self_event" }, 200, corsHeaders);
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Fetch defender row from `public.users`
  const { data: userRow, error: userErr } = await supabaseAdmin
    .from("users")
    .select("id, name, push_subscription, last_active_at, last_push_sent_at, data")
    .eq("id", attackEvent.targetId)
    .maybeSingle();

  if (userErr || !userRow) {
    return jsonResponse(
      {
        sent: false,
        skipped: true,
        reason: "defender_not_found",
        detail: userErr?.message,
      },
      200,
      corsHeaders
    );
  }

  const userData =
    userRow.data && typeof userRow.data === "object"
      ? ({ ...(userRow.data as Record<string, unknown>) } as Record<string, unknown>)
      : {};

  // 1. Check Subscription availability
  const subscription =
    parsePushSubscription(userRow.push_subscription) ||
    parsePushSubscription(userData.pushSubscription);

  if (!subscription) {
    return jsonResponse(
      { sent: false, skipped: true, reason: "no_push_subscription" },
      200,
      corsHeaders
    );
  }

  const nowMs = Date.now();

  // 2. Skip external push if player is actively inside the game
  const lastActiveMs = resolveLastActiveMs(userRow as Record<string, unknown>);
  if (lastActiveMs > 0 && nowMs - lastActiveMs < ACTIVE_WINDOW_MS) {
    return jsonResponse(
      {
        sent: false,
        skipped: true,
        reason: "player_active_in_game",
        idleSeconds: Math.round((nowMs - lastActiveMs) / 1000),
      },
      200,
      corsHeaders
    );
  }

  // 3. Deduplicate identical eventId (e.g. if both DB Webhook and client invoke trigger)
  if (attackEvent.eventId && userData.lastPushEventId === attackEvent.eventId) {
    return jsonResponse(
      { sent: false, skipped: true, reason: "duplicate_event_id" },
      200,
      corsHeaders
    );
  }

  // 4. Cooldown check (3 minutes per attacker + eventType)
  const cooldownMap: Record<string, number> =
    userData.pushCooldowns && typeof userData.pushCooldowns === "object"
      ? { ...(userData.pushCooldowns as Record<string, number>) }
      : {};

  const cooldownKey = `${attackEvent.eventType}_${attackEvent.attackerId || "unknown"}`;
  const lastReasonPushMs = Number(cooldownMap[cooldownKey] || 0);

  if (lastReasonPushMs > 0 && nowMs - lastReasonPushMs < COOLDOWN_MS) {
    return jsonResponse(
      {
        sent: false,
        skipped: true,
        reason: "cooldown_active",
        retryAfterSeconds: Math.ceil((COOLDOWN_MS - (nowMs - lastReasonPushMs)) / 1000),
      },
      200,
      corsHeaders
    );
  }

  // 5. Configure VAPID & Send Standard Web Push notification
  webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);

  const msg = buildArabicAttackMessage(attackEvent);
  const pushPayload = JSON.stringify({
    title: msg.title,
    body: msg.body,
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    tag: msg.tag,
    url: "/",
    data: {
      url: "/",
      eventId: attackEvent.eventId,
      eventType: attackEvent.eventType,
      attackerId: attackEvent.attackerId,
      attackerName: attackEvent.attackerName,
    },
  });

  try {
    await webpush.sendNotification(subscription, pushPayload, {
      TTL: 3600,
      urgency: "high",
    });

    // Persist cooldown & last_push_sent_at (prune stale entries older than 1 hour)
    const prunedCooldowns: Record<string, number> = {};
    for (const [k, ts] of Object.entries(cooldownMap)) {
      if (nowMs - Number(ts) < 60 * 60 * 1000) {
        prunedCooldowns[k] = Number(ts);
      }
    }
    prunedCooldowns[cooldownKey] = nowMs;

    userData.pushCooldowns = prunedCooldowns;
    if (attackEvent.eventId) {
      userData.lastPushEventId = attackEvent.eventId;
    }

    await supabaseAdmin
      .from("users")
      .update({
        last_push_sent_at: new Date(nowMs).toISOString(),
        data: userData,
      })
      .eq("id", attackEvent.targetId);

    return jsonResponse({ sent: true, tag: msg.tag }, 200, corsHeaders);
  } catch (pushErr: unknown) {
    const errObj = pushErr as { statusCode?: number; message?: string };
    const statusCode = Number(errObj?.statusCode || 0);

    // 404 or 410 Gone means the subscription expired or was revoked — clean it up
    if (statusCode === 404 || statusCode === 410) {
      delete userData.pushSubscription;
      await supabaseAdmin
        .from("users")
        .update({
          push_subscription: null,
          data: userData,
        })
        .eq("id", attackEvent.targetId);

      return jsonResponse(
        { sent: false, removedStaleSubscription: true, statusCode },
        200,
        corsHeaders
      );
    }

    console.error("[Web Push Send Error]:", errObj?.message || pushErr);
    return jsonResponse(
      { sent: false, error: errObj?.message || "Failed to send Web Push notification" },
      500,
      corsHeaders
    );
  }
});
