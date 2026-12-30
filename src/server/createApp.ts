import express from "express";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import dotenv from "dotenv";
import { requireAuth, AuthRequest } from "../middleware/auth";
import { getSafeSupabaseDiagnostics, getServerSupabaseClient } from "./supabaseAdmin";
import {
  getAllowedAdminEmails,
  getConfiguredAdminSecret,
  issueAdminSessionToken,
  issueOAuthStateToken,
  issuePlayerSessionToken,
  verifyAdminPasscodeInput,
  verifyAdminSessionToken,
  verifyOAuthStateToken,
  verifyPlayerSessionToken,
} from "./sessionTokens";
import {
  approveTransferOrder,
  createPendingTransferOrder,
  getTransferConfig,
  listTransferOrdersForAdmin,
  listTransferOrdersForUser,
  rejectTransferOrder,
  saveTransferConfig,
} from "./transferOrdersStore";
import { notifyNewTransferOrder } from "./orderNotifications";
import {
  getPlayerDetailForAdmin,
  searchPlayersForAdmin,
} from "./adminPlayersStore";
import {
  claimEventRewardForPlayer,
  createAdminEvent,
  deleteAdminEvent,
  grantResourcesToPlayer,
  listAdminEvents,
  listAdminGrantLogs,
  listPublicActiveEvents,
  updateAdminEvent,
} from "./adminRewardsStore";
import {
  acceptWarChallenge,
  cancelWarChallenge,
  claimWarChallengePrize,
  createWarChallenge,
  listWarChallenges,
} from "./warChallengesStore";
import { createRateLimiter, getClientIp } from "./rateLimiter";
import {
  MAX_BUILDING_LEVEL,
  MAX_OWNED_PER_SHIP_TYPE,
  clampBuildingLevel,
  countOwnedShipsBySpec,
  getFishHouseSkipGemCost,
  getFishHouseUpgradeCost,
  getFishHouseUpgradeDurationMs,
  getPurchasableShipSpec,
  getRequiredTowerLevelForShip,
  getShipHouseSkipGemCost,
  getShipHouseUpgradeCost,
  getShipHouseUpgradeDurationMs,
  isSubmarineLevel,
  resolveMonotonicBuildingLevel,
} from "../shared/progressionRules";

const envLocalPath = path.join(process.cwd(), ".env.local");
if (fs.existsSync(envLocalPath)) {
  dotenv.config({ path: envLocalPath, override: false });
}
dotenv.config({ override: false });

const PROTECTED_USER_DATA_FIELDS = new Set([
  "gold",
  "gems",
  "redGems",
  "exp",
  "level",
  "shipTowerLevel",
  "fishStorageLevel",
  "shipTowerUpgrade",
  "fishStorageUpgrade",
  "email",
  "role",
  "isAdmin",
  "fulfilledPaymentIds",
  "claimedEventIds",
  "currentSessionId",
  "currentDeviceId",
  "sessionStatus",
  "push_subscription",
]);

function safeJsonForScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function getAllowedAdminOrigins(): Set<string> {
  const raw = String(process.env.ADMIN_ALLOWED_ORIGINS || "").trim();
  const allowed = new Set<string>();
  if (raw && raw !== "*") {
    raw
      .split(",")
      .map((origin) => origin.trim().replace(/\/+$/, ""))
      .filter((o) => o && o !== "*")
      .forEach((o) => allowed.add(o));
  }
  const appUrl = String(process.env.APP_URL || "").trim().replace(/\/+$/, "");
  if (appUrl && /^https?:\/\//i.test(appUrl)) {
    try {
      allowed.add(new URL(appUrl).origin);
    } catch {
      // ignore invalid APP_URL
    }
  }
  return allowed;
}

function isOriginAllowedForAdmin(requestOrigin: string, req: express.Request): boolean {
  if (!requestOrigin) return true;
  let parsed: URL;
  try {
    parsed = new URL(requestOrigin);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;

  const rawAllowed = String(process.env.ADMIN_ALLOWED_ORIGINS || "").trim();
  if (!rawAllowed || rawAllowed === "*") {
    return true;
  }

  const allowedOrigins = getAllowedAdminOrigins();
  if (allowedOrigins.has(parsed.origin)) return true;

  const host = String(req.get("host") || "").trim().toLowerCase();
  if (host && parsed.host.toLowerCase() === host) return true;

  if (
    process.env.NODE_ENV !== "production" &&
    (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
  ) {
    return true;
  }
  return false;
}

function isStandaloneAdminCorsPath(pathname: string): boolean {
  return (
    pathname === "/api/health" ||
    pathname === "/api/transfer-config" ||
    pathname === "/api/admin" ||
    pathname.startsWith("/api/admin/")
  );
}

interface AdminAuthRequest extends AuthRequest {
  adminIdentity?: string;
}

async function resolveAdminIdentity(
  req: express.Request
): Promise<{ isAdmin: true; identity: string; method: "supabase" | "passcode" } | { isAdmin: false }> {
  const adminHeader = String(req.headers["x-admin-token"] || "").trim();
  if (adminHeader) {
    const verified = verifyAdminSessionToken(adminHeader);
    if (verified) {
      return { isAdmin: true, identity: verified.identity, method: "passcode" };
    }
  }

  const authHeader = String(req.headers.authorization || "").trim();
  if (authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token.startsWith("adm.")) {
      const verified = verifyAdminSessionToken(token);
      if (verified) {
        return { isAdmin: true, identity: verified.identity, method: "passcode" };
      }
      return { isAdmin: false };
    }

    const allowedAdminEmails = getAllowedAdminEmails();
    if (allowedAdminEmails.size === 0) {
      return { isAdmin: false };
    }

    // Verify native Supabase Auth JWT (no Firebase Admin)
    const sb = getServerSupabaseClient();
    if (!sb.ok) {
      return { isAdmin: false };
    }
    try {
      const { data, error } = await sb.client.auth.getUser(token);
      if (error || !data?.user) {
        return { isAdmin: false };
      }
      const email = String(data.user.email || "").trim().toLowerCase();
      if (email && allowedAdminEmails.has(email)) {
        return { isAdmin: true, identity: email, method: "supabase" };
      }
    } catch {
      return { isAdmin: false };
    }
  }

  return { isAdmin: false };
}

const requireAdmin = async (
  req: AdminAuthRequest,
  res: express.Response,
  next: express.NextFunction
) => {
  const adminState = await resolveAdminIdentity(req);
  if (!adminState.isAdmin) {
    return res.status(403).json({
      success: false,
      error: "صلاحية الإدارة مطلوبة للوصول إلى لوحة مراجعة طلبات التحويل.",
    });
  }
  req.adminIdentity = adminState.identity;
  next();
};

function requireSupabase(res: express.Response) {
  const sb = getServerSupabaseClient();
  if (!sb.ok) {
    console.error("[requireSupabase] Supabase client is not configured:", {
      reasonCode: sb.reasonCode,
      diagnostics: getSafeSupabaseDiagnostics(sb.env),
    });
    res.status(503).json({
      success: false,
      code: "SUPABASE_NOT_CONFIGURED",
      reasonCode: sb.reasonCode,
      error: sb.error,
      hint: sb.hint,
      retryable: true,
      missingEnv: sb.env.missingVars,
    });
    return null;
  }
  return sb.client;
}

export function createApiApp(): express.Express {
  const app = express();
  app.disable("x-powered-by");

  const adminAuthLimiter = createRateLimiter({
    keyPrefix: "admin_auth",
    windowMs: 15 * 60 * 1000,
    max: 8,
    message: "تم تجاوز الحد المسموح لمحاولات الدخول الإداري. يرجى الانتظار 15 دقيقة والمحاولة مجدداً.",
  });

  const adminApiLimiter = createRateLimiter({
    keyPrefix: "admin_api",
    windowMs: 60 * 1000,
    max: 120,
    message: "طلبات إدارية كثيرة جداً. يرجى الانتظار قليلاً والمحاولة مجدداً.",
  });

  const playerSessionLimiter = createRateLimiter({
    keyPrefix: "player_session",
    windowMs: 5 * 60 * 1000,
    max: 20,
    message: "تم تجاوز عدد محاولات بدء الجلسة. يرجى المحاولة بعد عدة دقائق.",
  });

  const verifyTokenLimiter = createRateLimiter({
    keyPrefix: "verify_token",
    windowMs: 5 * 60 * 1000,
    max: 40,
    message: "تم تجاوز عدد محاولات التحقق من الجلسة مؤقتاً.",
  });

  const deleteAccountLimiter = createRateLimiter({
    keyPrefix: "delete_account",
    windowMs: 15 * 60 * 1000,
    max: 5,
    message: "تم تجاوز عدد محاولات حذف الحساب. يرجى الانتظار قليلاً.",
  });

  const oauthLimiter = createRateLimiter({
    keyPrefix: "oauth",
    windowMs: 5 * 60 * 1000,
    max: 20,
    message: "تم تجاوز عدد محاولات تسجيل الدخول عبر Google مؤقتاً.",
  });

  const transferOrderIpLimiter = createRateLimiter({
    keyPrefix: "transfer_order_ip",
    windowMs: 15 * 60 * 1000,
    max: 12,
    message: "تم إرسال عدة طلبات تحويل من نفس الشبكة. يرجى الانتظار 15 دقيقة.",
  });

  const transferOrderUserLimiter = createRateLimiter({
    keyPrefix: "transfer_order_user",
    windowMs: 15 * 60 * 1000,
    max: 6,
    keyGenerator: (req) => String((req as AuthRequest).user?.uid || getClientIp(req)),
    message: "تم إرسال عدة طلبات تحويل خلال وقت قصير. يرجى الانتظار 15 دقيقة قبل إرسال طلب جديد.",
  });

  // Baseline security headers (safe for iframe preview; omits X-Frame-Options: DENY)
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    next();
  });

  // CORS support for the standalone Admin Panel (auth relies on x-admin-token / Bearer headers, never cookies)
  app.use((req, res, next) => {
    if (!isStandaloneAdminCorsPath(req.path)) {
      return next();
    }

    const requestOrigin = String(req.headers.origin || "").trim().replace(/\/+$/, "");

    if (requestOrigin && isOriginAllowedForAdmin(requestOrigin, req)) {
      res.setHeader("Access-Control-Allow-Origin", requestOrigin);
      res.setHeader("Vary", "Origin");
    } else if (!requestOrigin) {
      res.setHeader("Access-Control-Allow-Origin", "*");
    } else {
      res.setHeader("Vary", "Origin");
    }

    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, x-admin-token");
    res.setHeader("Access-Control-Max-Age", "86400");

    if (req.method === "OPTIONS") {
      return res.sendStatus(204);
    }

    return next();
  });

  app.use("/api/admin", adminApiLimiter);

  app.use(express.json({ limit: "6mb" }));

  // Handle malformed JSON request bodies clearly with JSON 400
  app.use(
    (err: any, _req: express.Request, res: express.Response, next: express.NextFunction) => {
      if (err?.type === "entity.too.large" || err?.status === 413) {
        return res.status(413).json({
          success: false,
          error: "حجم صورة الإيصال أو بيانات الطلب كبير جداً. يرجى اختيار صورة بحجم لا يتجاوز 4 ميجابايت.",
        });
      }
      if (err && (err.type === "entity.parse.failed" || err instanceof SyntaxError)) {
        return res.status(400).json({
          success: false,
          error: "صيغة بيانات الطلب (JSON) غير صالحة.",
        });
      }
      next(err);
    }
  );

  // Health check endpoint (returns readiness boolean only; never exposes env variable names or secrets)
  app.get("/api/health", (_req, res) => {
    const sb = getServerSupabaseClient();
    res.json({
      status: "ok",
      supabaseConfigured: sb.ok,
    });
  });

  // ============================================================================
  // Supabase-Backed Player Session Issuance (100% Free of Firebase Auth/Admin)
  // ============================================================================

  app.post("/api/auth/player-session", playerSessionLimiter, async (req, res) => {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    try {
      const userId = typeof req.body?.userId === "string" ? req.body.userId.trim().slice(0, 128) : "";
      const sessionId = typeof req.body?.sessionId === "string" ? req.body.sessionId.trim().slice(0, 200) : "";
      const deviceId = typeof req.body?.deviceId === "string" ? req.body.deviceId.trim().slice(0, 200) : "";
      const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase().slice(0, 160) : "";

      if (!userId) {
        return res.status(400).json({
          success: false,
          error: "معرّف اللاعب (userId) مطلوب لبدء جلسة المتجر.",
        });
      }

      const { data: userRow, error } = await supabase
        .from("users")
        .select("id, name, email, data")
        .eq("id", userId)
        .maybeSingle();

      if (error) {
        console.error("[POST /api/auth/player-session] Supabase error:", error);
        const msg = String(error.message || "").toLowerCase();
        const isMissingTable =
          String(error.code || "").toUpperCase() === "42P01" ||
          String(error.code || "").toUpperCase() === "PGRST205" ||
          msg.includes("does not exist") ||
          msg.includes("schema cache");
        return res.status(isMissingTable ? 503 : 500).json({
          success: false,
          error: isMissingTable
            ? "جدول users غير موجود في قاعدة بيانات Supabase. يرجى تنفيذ أوامر supabase_schema.sql."
            : `تعذر التحقق من حساب اللاعب في Supabase: ${error.message}`,
        });
      }

      if (!userRow) {
        return res.status(401).json({
          success: false,
          code: "USER_DELETED",
          accountDeleted: true,
          error:
            "لم يتم العثور على سجل حسابك في قاعدة بيانات Supabase (جدول users). يرجى تسجيل الدخول أو إنشاء حساب جديد.",
        });
      }

      const rowData = userRow.data && typeof userRow.data === "object" ? userRow.data : {};
      if (rowData.sessionStatus === "EXPIRED") {
        return res.status(401).json({
          success: false,
          code: "SESSION_EXPIRED",
          error: "انتهت صلاحية جلستك الحالية أو تم تسجيل الدخول من جهاز آخر. حدّث الصفحة وأعد المحاولة.",
        });
      }

      const dbSessionId = String(rowData.currentSessionId || "").trim();
      const dbDeviceId = String(rowData.currentDeviceId || "").trim();
      const dbEmail = String(userRow.email || rowData.email || "").trim().toLowerCase();

      if (dbSessionId) {
        const sessionMatched =
          (sessionId && sessionId === dbSessionId) ||
          (deviceId && dbDeviceId && deviceId === dbDeviceId);
        if (!sessionMatched) {
          return res.status(401).json({
            success: false,
            error: "تعذر مطابقة جلسة الجهاز الحالية مع قاعدة البيانات. حدّث الصفحة وأعد المحاولة.",
          });
        }
      } else if (dbDeviceId) {
        if (!deviceId || deviceId !== dbDeviceId) {
          return res.status(401).json({
            success: false,
            error: "تعذر مطابقة معرّف الجهاز الحالي مع قاعدة البيانات.",
          });
        }
      } else if (dbEmail) {
        if (!email || email !== dbEmail) {
          return res.status(401).json({
            success: false,
            error: "بيانات البريد الإلكتروني غير مطابقة لسجل الحساب في Supabase.",
          });
        }
      } else {
        return res.status(401).json({
          success: false,
          error: "تعذر التحقق من هوية صاحب الحساب. يرجى إعادة تسجيل الدخول والمحاولة مجدداً.",
        });
      }

      const resolvedName = String(rowData.username || userRow.name || "قبطان").trim();
      const session = issuePlayerSessionToken({
        uid: String(userRow.id),
        email: dbEmail || email,
        name: resolvedName,
      });

      return res.json({
        success: true,
        playerToken: session.token,
        expiresAt: session.expiresAt,
        user: {
          uid: String(userRow.id),
          email: dbEmail || email,
          name: resolvedName,
        },
      });
    } catch (err: any) {
      console.error("[POST /api/auth/player-session] unexpected error:", err);
      return res.status(500).json({
        success: false,
        error: err?.message || "حدث خطأ داخلي أثناء التحقق من جلسة اللاعب.",
      });
    }
  });

  // ============================================================================
  // Direct Bank / Wallet Transfer Recharge System (Manual Review — 100% Supabase)
  // ============================================================================

  // Public non-secret transfer destination details shown to players
  app.get("/api/transfer-config", async (_req, res) => {
    const sb = getServerSupabaseClient();
    if (!sb.ok) {
      console.error("[GET /api/transfer-config] Supabase client unavailable:", {
        reasonCode: sb.reasonCode,
        diagnostics: getSafeSupabaseDiagnostics(sb.env),
      });
      return res.status(503).json({
        success: false,
        code: "SUPABASE_NOT_CONFIGURED",
        reasonCode: sb.reasonCode,
        keyMode: sb.env.keyType,
        error: sb.error,
        hint: sb.hint,
        retryable: true,
        missingEnv: sb.env.missingVars,
      });
    }

    try {
      const config = await getTransferConfig(sb.client, sb.env);
      return res.json({
        success: true,
        mode: "direct_transfer_review",
        currency: "SAR",
        config,
      });
    } catch (error: any) {
      const status = Number(error?.statusCode) >= 400 ? Number(error.statusCode) : 500;
      const reasonCode = typeof error?.reasonCode === "string" ? error.reasonCode : "SUPABASE_QUERY_FAILED";
      const hint = typeof error?.hint === "string" ? error.hint : undefined;
      const supabaseHttpStatus =
        typeof error?.supabaseHttpStatus === "number" ? error.supabaseHttpStatus : null;
      console.error("[GET /api/transfer-config] Failed to load app_settings:", {
        status,
        reasonCode,
        supabaseHttpStatus,
        message: error?.message || "unknown error",
        diagnostics: getSafeSupabaseDiagnostics(sb.env),
      });
      return res.status(status).json({
        success: false,
        reasonCode,
        httpStatus: supabaseHttpStatus,
        keyMode: sb.env.keyType,
        hint,
        retryable: true,
        error: error?.message || "تعذر تحميل بيانات التحويل البنكي حالياً.",
      });
    }
  });

  // Create a new PENDING transfer order (never credits gems/ships automatically)
  app.post(
    "/api/transfer-orders",
    transferOrderIpLimiter,
    requireAuth,
    transferOrderUserLimiter,
    async (req: AuthRequest, res) => {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    try {
      const uid = req.user?.uid;
      if (!uid) {
        return res.status(401).json({
          success: false,
          error: "يجب تسجيل الدخول أولاً لإرسال طلب التحويل.",
        });
      }

      const { packageId, referenceNumber, senderName, proofNote, receiptImage } = req.body || {};
      if (typeof packageId !== "string" || !packageId.trim()) {
        return res.status(400).json({ success: false, error: "معرف الباقة غير صالح." });
      }
      if (referenceNumber !== undefined && referenceNumber !== null && typeof referenceNumber !== "string") {
        return res.status(400).json({
          success: false,
          error: "صيغة رقم المرجع / العملية غير صالحة.",
        });
      }

      const normalizedReceiptInput =
        receiptImage &&
        typeof receiptImage === "object" &&
        typeof receiptImage.dataUrl === "string" &&
        receiptImage.dataUrl.trim()
          ? {
              dataUrl: receiptImage.dataUrl,
              fileName: typeof receiptImage.fileName === "string" ? receiptImage.fileName : undefined,
            }
          : null;

      if (!normalizedReceiptInput) {
        return res.status(400).json({
          success: false,
          error: "يرجى إرفاق صورة إيصال التحويل أولاً قبل إرسال الطلب.",
        });
      }

      // Server ignores any client-supplied price or reward values and resolves strictly from packageId
      const result = await createPendingTransferOrder(supabase, {
        userId: uid,
        playerName: String(req.user?.name || "").trim(),
        playerEmail: String(req.user?.email || "").trim(),
        packageId: packageId.trim(),
        referenceNumber: typeof referenceNumber === "string" ? referenceNumber : "",
        senderName: typeof senderName === "string" ? senderName : "",
        proofNote: typeof proofNote === "string" ? proofNote : "",
        receiptImage: normalizedReceiptInput,
      });

      if (!result.ok) {
        return res.status(result.status).json({
          success: false,
          error: result.error,
        });
      }

      // Send external Telegram / webhook notification safely without failing order submission
      try {
        await notifyNewTransferOrder(result.order);
      } catch (notifyErr) {
        console.error("[POST /api/transfer-orders] notification hook error:", notifyErr);
      }

      return res.status(201).json({
        success: true,
        order: result.order,
        message:
          "تم استلام طلب التحويل بنجاح وحالته الآن (قيد المراجعة). سيتم إضافة الجواهر/العناصر لحسابك فور التحقق من التحويل واعتماد الطلب.",
      });
    } catch (error: any) {
      console.error("[POST /api/transfer-orders] error:", error);
      const status = Number(error?.statusCode) >= 400 ? Number(error.statusCode) : 500;
      return res.status(status).json({
        success: false,
        error: error?.message || "حدث خطأ داخلي أثناء حفظ طلب التحويل.",
      });
    }
  });

  // Fetch authenticated player's own transfer orders
  app.get("/api/transfer-orders/my", requireAuth, async (req: AuthRequest, res) => {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    try {
      const uid = req.user?.uid;
      if (!uid) {
        return res.status(401).json({ success: false, error: "يجب تسجيل الدخول أولاً." });
      }
      const orders = await listTransferOrdersForUser(supabase, uid);
      return res.json({ success: true, orders });
    } catch (error: any) {
      console.error("[GET /api/transfer-orders/my] error:", error);
      const status = Number(error?.statusCode) >= 400 ? Number(error.statusCode) : 500;
      return res.status(status).json({
        success: false,
        error: error?.message || "تعذر جلب سجل طلبات التحويل الخاصة بك.",
      });
    }
  });

  // Check whether current caller has admin privileges (fail-closed; never leaks server secrets/config)
  app.get("/api/admin/me", async (req, res) => {
    const state = await resolveAdminIdentity(req);
    if (state.isAdmin) {
      return res.json({
        success: true,
        isAdmin: true,
        identity: state.identity,
        method: state.method,
      });
    }
    return res.json({
      success: true,
      isAdmin: false,
    });
  });

  // Hidden Admin Passcode login (requires ADMIN_PANEL_SECRET env var; rate-limited; returns short-lived HMAC token held in memory only)
  app.post("/api/admin/auth", adminAuthLimiter, (req, res) => {
    const configuredSecret = getConfiguredAdminSecret();
    if (!configuredSecret) {
      return res.status(403).json({
        success: false,
        error: "الدخول الإداري برمز غير مفعل على الخادم (ADMIN_PANEL_SECRET غير مضبوط).",
      });
    }

    const passcode = typeof req.body?.passcode === "string" ? req.body.passcode.trim() : "";
    if (!passcode || !verifyAdminPasscodeInput(passcode)) {
      return res.status(403).json({
        success: false,
        error: "رمز الدخول الإداري غير صحيح.",
      });
    }

    const session = issueAdminSessionToken("admin_passcode");
    return res.json({
      success: true,
      adminToken: session.token,
      expiresAt: session.expiresAt,
      identity: "admin_passcode",
    });
  });

  // Admin: list transfer orders with optional status filter
  app.get("/api/admin/transfer-orders", requireAdmin, async (req: AdminAuthRequest, res) => {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    try {
      const statusParam = typeof req.query.status === "string" ? req.query.status.trim() : "all";
      const allOrders = await listTransferOrdersForAdmin(supabase);
      const filteredOrders =
        statusParam === "pending" || statusParam === "approved" || statusParam === "rejected"
          ? allOrders.filter((o) => o.status === statusParam)
          : allOrders;

      return res.json({
        success: true,
        orders: filteredOrders,
        counts: {
          all: allOrders.length,
          pending: allOrders.filter((o) => o.status === "pending").length,
          approved: allOrders.filter((o) => o.status === "approved").length,
          rejected: allOrders.filter((o) => o.status === "rejected").length,
        },
      });
    } catch (error: any) {
      console.error("[GET /api/admin/transfer-orders] error:", error);
      const status = Number(error?.statusCode) >= 400 ? Number(error.statusCode) : 500;
      return res.status(status).json({
        success: false,
        error: error?.message || "تعذر جلب قائمة طلبات التحويل.",
      });
    }
  });

  // Admin: approve a pending transfer order and credit rewards to player in Supabase ONCE
  app.post(
    "/api/admin/transfer-orders/:orderId/approve",
    requireAdmin,
    async (req: AdminAuthRequest, res) => {
      const supabase = requireSupabase(res);
      if (!supabase) return;

      try {
        const orderId = String(req.params.orderId || "").trim();
        const reviewNote = typeof req.body?.reviewNote === "string" ? req.body.reviewNote : "";

        const result = await approveTransferOrder(supabase, {
          orderId,
          reviewedBy: req.adminIdentity || "admin",
          reviewNote,
        });

        if (!result.ok) {
          return res.status(result.status).json({
            success: false,
            error: result.error,
          });
        }

        return res.json({
          success: true,
          order: result.order,
          newGems: result.newGems,
          message: "تم اعتماد الطلب وإضافة الجواهر/العناصر لحساب اللاعب في Supabase مرة واحدة بنجاح.",
        });
      } catch (error: any) {
        console.error("[POST /api/admin/transfer-orders/:orderId/approve] error:", error);
        const status = Number(error?.statusCode) >= 400 ? Number(error.statusCode) : 500;
        return res.status(status).json({
          success: false,
          error: error?.message || "حدث خطأ داخلي أثناء اعتماد الطلب.",
        });
      }
    }
  );

  // Admin: reject a pending transfer order without adding any rewards
  app.post(
    "/api/admin/transfer-orders/:orderId/reject",
    requireAdmin,
    async (req: AdminAuthRequest, res) => {
      const supabase = requireSupabase(res);
      if (!supabase) return;

      try {
        const orderId = String(req.params.orderId || "").trim();
        const reviewNote = typeof req.body?.reviewNote === "string" ? req.body.reviewNote : "";

        const result = await rejectTransferOrder(supabase, {
          orderId,
          reviewedBy: req.adminIdentity || "admin",
          reviewNote,
        });

        if (!result.ok) {
          return res.status(result.status).json({
            success: false,
            error: result.error,
          });
        }

        return res.json({
          success: true,
          order: result.order,
          message: "تم رفض الطلب بنجاح دون إضافة أي عناصر لحساب اللاعب.",
        });
      } catch (error: any) {
        console.error("[POST /api/admin/transfer-orders/:orderId/reject] error:", error);
        const status = Number(error?.statusCode) >= 400 ? Number(error.statusCode) : 500;
        return res.status(status).json({
          success: false,
          error: error?.message || "حدث خطأ داخلي أثناء رفض الطلب.",
        });
      }
    }
  );

  // Admin: update editable client bank/wallet transfer destination settings
  app.put("/api/admin/transfer-config", requireAdmin, async (req: AdminAuthRequest, res) => {
    const sb = getServerSupabaseClient();
    if (!sb.ok) {
      return requireSupabase(res);
    }

    try {
      const { bankName, accountHolder, iban, accountNumber, stcPay, instructions } = req.body || {};
      if (typeof bankName !== "string" || !bankName.trim()) {
        return res.status(400).json({ success: false, error: "اسم البنك أو وسيلة التحويل مطلوب." });
      }
      if (typeof accountHolder !== "string" || !accountHolder.trim()) {
        return res.status(400).json({ success: false, error: "اسم صاحب الحساب مطلوب." });
      }
      if (
        (typeof iban !== "string" || !iban.trim()) &&
        (typeof accountNumber !== "string" || !accountNumber.trim()) &&
        (typeof stcPay !== "string" || !stcPay.trim())
      ) {
        return res.status(400).json({
          success: false,
          error: "يرجى إدخال رقم الآيبان أو رقم الحساب أو رقم المحفظة على الأقل.",
        });
      }

      const saved = await saveTransferConfig(
        sb.client,
        {
          bankName,
          accountHolder,
          iban: typeof iban === "string" ? iban : "",
          accountNumber: typeof accountNumber === "string" ? accountNumber : "",
          stcPay: typeof stcPay === "string" ? stcPay : "",
          instructions: typeof instructions === "string" ? instructions : "",
        },
        sb.env
      );

      return res.json({
        success: true,
        config: saved,
        message: "تم حفظ بيانات التحويل المباشر بنجاح.",
      });
    } catch (error: any) {
      console.error("[PUT /api/admin/transfer-config] error:", {
        reasonCode: error?.reasonCode || "UNKNOWN",
        supabaseHttpStatus: error?.supabaseHttpStatus ?? null,
        message: error?.message || "unknown error",
      });
      const status = Number(error?.statusCode) >= 400 ? Number(error.statusCode) : 500;
      return res.status(status).json({
        success: false,
        reasonCode: typeof error?.reasonCode === "string" ? error.reasonCode : undefined,
        hint: typeof error?.hint === "string" ? error.hint : undefined,
        error: error?.message || "تعذر حفظ بيانات التحويل المباشر.",
      });
    }
  });

  // Admin: search players by id/name/email with quick sort options
  app.get("/api/admin/players", requireAdmin, async (req: AdminAuthRequest, res) => {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    try {
      const result = await searchPlayersForAdmin(supabase, {
        query: req.query.q,
        sort: req.query.sort,
        limit: req.query.limit,
      });

      return res.json({
        success: true,
        players: result.players,
        totalMatched: result.totalMatched,
        scannedCount: result.scannedCount,
        sort: result.sort,
        truncatedScan: result.truncatedScan,
      });
    } catch (error: any) {
      console.error("[GET /api/admin/players] error:", error);
      const status = Number(error?.statusCode) >= 400 ? Number(error.statusCode) : 500;
      return res.status(status).json({
        success: false,
        error: error?.message || "تعذر جلب قائمة اللاعبين من قاعدة البيانات.",
      });
    }
  });

  // Admin: fetch a single player's full sanitized profile and linked transfer orders
  app.get("/api/admin/players/:playerId", requireAdmin, async (req: AdminAuthRequest, res) => {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    try {
      const result = await getPlayerDetailForAdmin(supabase, req.params.playerId);
      if (!result.ok) {
        return res.status(result.status).json({
          success: false,
          error: result.error,
        });
      }
      return res.json({
        success: true,
        player: result.player,
      });
    } catch (error: any) {
      console.error("[GET /api/admin/players/:playerId] error:", error);
      const status = Number(error?.statusCode) >= 400 ? Number(error.statusCode) : 500;
      return res.status(status).json({
        success: false,
        error: error?.message || "تعذر جلب ملف اللاعب من قاعدة البيانات.",
      });
    }
  });

  // Admin: grant gold and/or gems directly to a player in Supabase + record audit log
  app.post("/api/admin/players/:playerId/grant", requireAdmin, async (req: AdminAuthRequest, res) => {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    try {
      const { gold, gems, reason } = req.body || {};
      const result = await grantResourcesToPlayer(supabase, {
        playerId: req.params.playerId,
        goldDelta: gold,
        gemsDelta: gems,
        reason,
        grantedBy: req.adminIdentity || "admin",
      });

      if (!result.ok) {
        return res.status(result.status).json({
          success: false,
          error: result.error,
        });
      }

      return res.json({
        success: true,
        grant: result.grant,
        newGold: result.newGold,
        newGems: result.newGems,
        message: "تم إرسال المكافأة وإضافتها فوراً لحساب اللاعب في Supabase.",
      });
    } catch (error: any) {
      console.error("[POST /api/admin/players/:playerId/grant] error:", error);
      return res.status(500).json({
        success: false,
        error: error?.message || "حدث خطأ داخلي أثناء إرسال المكافأة للاعب.",
      });
    }
  });

  // Admin: list recent gold/gems grant logs
  app.get("/api/admin/grants", requireAdmin, async (_req: AdminAuthRequest, res) => {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    try {
      const result = await listAdminGrantLogs(supabase);
      if (!result.ok) {
        return res.status(result.status).json({ success: false, error: result.error });
      }
      return res.json({ success: true, logs: result.logs });
    } catch (error: any) {
      console.error("[GET /api/admin/grants] error:", error);
      return res.status(500).json({
        success: false,
        error: error?.message || "تعذر جلب سجل الهدايا الإدارية.",
      });
    }
  });

  // Admin: list all events & rewards (active, paused, expired)
  app.get("/api/admin/events", requireAdmin, async (_req: AdminAuthRequest, res) => {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    try {
      const result = await listAdminEvents(supabase);
      if (!result.ok) {
        return res.status(result.status).json({ success: false, error: result.error });
      }
      return res.json({ success: true, events: result.events });
    } catch (error: any) {
      console.error("[GET /api/admin/events] error:", error);
      return res.status(500).json({
        success: false,
        error: error?.message || "تعذر جلب قائمة الفعاليات والجوائز.",
      });
    }
  });

  // Admin: create a new event or claimable reward
  app.post("/api/admin/events", requireAdmin, async (req: AdminAuthRequest, res) => {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    try {
      const result = await createAdminEvent(supabase, req.body || {}, req.adminIdentity || "admin");
      if (!result.ok) {
        return res.status(result.status).json({ success: false, error: result.error });
      }
      return res.status(201).json({
        success: true,
        event: result.event,
        events: result.events,
        message: "تم نشر الفعالية/الجائزة بنجاح وستظهر للاعبين مباشرة.",
      });
    } catch (error: any) {
      console.error("[POST /api/admin/events] error:", error);
      return res.status(500).json({
        success: false,
        error: error?.message || "تعذر إنشاء الفعالية أو الجائزة.",
      });
    }
  });

  // Admin: update or toggle an existing event
  app.put("/api/admin/events/:eventId", requireAdmin, async (req: AdminAuthRequest, res) => {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    try {
      const result = await updateAdminEvent(supabase, String(req.params.eventId || ""), req.body || {});
      if (!result.ok) {
        return res.status(result.status).json({ success: false, error: result.error });
      }
      return res.json({
        success: true,
        event: result.event,
        events: result.events,
        message: "تم تحديث الفعالية بنجاح.",
      });
    } catch (error: any) {
      console.error("[PUT /api/admin/events/:eventId] error:", error);
      return res.status(500).json({
        success: false,
        error: error?.message || "تعذر تحديث الفعالية.",
      });
    }
  });

  // Admin: delete an event
  app.delete("/api/admin/events/:eventId", requireAdmin, async (req: AdminAuthRequest, res) => {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    try {
      const result = await deleteAdminEvent(supabase, String(req.params.eventId || ""));
      if (!result.ok) {
        return res.status(result.status).json({ success: false, error: result.error });
      }
      return res.json({
        success: true,
        events: result.events,
        message: "تم حذف الفعالية بنجاح.",
      });
    } catch (error: any) {
      console.error("[DELETE /api/admin/events/:eventId] error:", error);
      return res.status(500).json({
        success: false,
        error: error?.message || "تعذر حذف الفعالية.",
      });
    }
  });

  // Public: list currently active non-expired events for players in the game
  app.get("/api/events", async (_req, res) => {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    try {
      const result = await listPublicActiveEvents(supabase);
      if (!result.ok) {
        return res.status(result.status).json({ success: false, error: result.error });
      }
      return res.json({ success: true, events: result.events });
    } catch (error: any) {
      console.error("[GET /api/events] error:", error);
      return res.status(500).json({
        success: false,
        error: error?.message || "تعذر جلب الفعاليات النشطة حالياً.",
      });
    }
  });

  const eventClaimLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 20,
    keyPrefix: "event-claim",
    keyGenerator: (req) => `claim:${(req as AuthRequest).user?.uid || getClientIp(req)}`,
    message: "محاولات استلام متكررة جداً. يرجى الانتظار قليلاً.",
  });

  // Player: claim an active event reward strictly once per account
  app.post("/api/events/:eventId/claim", requireAuth, eventClaimLimiter, async (req: AuthRequest, res) => {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    try {
      const uid = req.user?.uid;
      if (!uid) {
        return res.status(401).json({ success: false, error: "يجب تسجيل الدخول أولاً لاستلام الجائزة." });
      }
      const result = await claimEventRewardForPlayer(supabase, {
        userId: uid,
        eventId: req.params.eventId,
      });
      if (!result.ok) {
        return res.status(result.status).json({
          success: false,
          code: result.code,
          error: result.error,
        });
      }
      return res.json({
        success: true,
        ...result,
      });
    } catch (error: any) {
      console.error("[POST /api/events/:eventId/claim] error:", error);
      return res.status(500).json({
        success: false,
        error: error?.message || "تعذر استلام جائزة الفعالية حالياً.",
      });
    }
  });

  // =========================================================================
  // 1v1 War Challenges System (Public Global Challenge + 24h Prep + 24h War + 3d Rest + 50% Prize Pool)
  // =========================================================================
  const warChallengeLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 15,
    keyPrefix: "war-challenge",
    keyGenerator: (req) => `wc:${(req as AuthRequest).user?.uid || getClientIp(req)}`,
    message: "محاولات متكررة جداً في ساحة التحديات. يرجى الانتظار لحظة.",
  });

  // Public (optional Bearer token for accurate caller cooldown/active match info)
  app.get("/api/war-challenges", async (req, res) => {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    try {
      let viewerUid: string | undefined;
      const authHeader = String(req.headers.authorization || "").trim();
      if (authHeader.startsWith("Bearer ")) {
        const token = authHeader.slice(7).trim();
        if (token.startsWith("usr.")) {
          const verified = verifyPlayerSessionToken(token);
          if (verified?.uid) viewerUid = verified.uid;
        } else if (token) {
          try {
            const { data } = await supabase.auth.getUser(token);
            if (data?.user?.id) viewerUid = data.user.id;
          } catch {
            // Optional viewer lookup failed — continue as public viewer
          }
        }
      }

      const result = await listWarChallenges(supabase, viewerUid);
      if (!result.ok) {
        return res.status(result.status).json({ success: false, error: result.error });
      }
      return res.json({
        success: true,
        challenges: result.challenges,
        myCooldownEndsAt: result.myCooldownEndsAt,
        myActiveChallengeId: result.myActiveChallengeId,
      });
    } catch (error: any) {
      console.error("[GET /api/war-challenges] error:", error);
      return res.status(500).json({
        success: false,
        error: error?.message || "تعذر جلب تحديات الحرب حالياً.",
      });
    }
  });

  // Player: send a new war challenge to General Chat (strict 3-day cooldown)
  app.post("/api/war-challenges", requireAuth, warChallengeLimiter, async (req: AuthRequest, res) => {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    try {
      const uid = req.user?.uid;
      if (!uid) {
        return res.status(401).json({ success: false, error: "يجب تسجيل الدخول أولاً لإرسال تحدٍ." });
      }
      const result = await createWarChallenge(supabase, {
        userId: uid,
        note: req.body?.note,
      });
      if (!result.ok) {
        return res.status(result.status).json({ success: false, error: result.error });
      }
      return res.status(201).json({
        success: true,
        challenge: result.challenge,
        myCooldownEndsAt: result.myCooldownEndsAt,
        message: "تم نشر تحدي الحرب في الدردشة العامة بنجاح!",
      });
    } catch (error: any) {
      console.error("[POST /api/war-challenges] error:", error);
      return res.status(500).json({
        success: false,
        error: error?.message || "تعذر إرسال التحدي حالياً.",
      });
    }
  });

  // Player: accept an open challenge (starts 1-day prep -> 1-day war)
  app.post("/api/war-challenges/:challengeId/accept", requireAuth, warChallengeLimiter, async (req: AuthRequest, res) => {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    try {
      const uid = req.user?.uid;
      if (!uid) {
        return res.status(401).json({ success: false, error: "يجب تسجيل الدخول أولاً لقبول التحدي." });
      }
      const result = await acceptWarChallenge(supabase, {
        challengeId: String(req.params.challengeId || "").trim(),
        userId: uid,
      });
      if (!result.ok) {
        return res.status(result.status).json({ success: false, error: result.error });
      }
      return res.json({
        success: true,
        challenge: result.challenge,
        message: "تم قبول التحدي! بدأ يوم الاستعداد لمدة 24 ساعة.",
      });
    } catch (error: any) {
      console.error("[POST /api/war-challenges/:challengeId/accept] error:", error);
      return res.status(500).json({
        success: false,
        error: error?.message || "تعذر قبول التحدي حالياً.",
      });
    }
  });

  // Player: cancel their own still-open challenge
  app.post("/api/war-challenges/:challengeId/cancel", requireAuth, warChallengeLimiter, async (req: AuthRequest, res) => {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    try {
      const uid = req.user?.uid;
      if (!uid) {
        return res.status(401).json({ success: false, error: "يجب تسجيل الدخول أولاً." });
      }
      const result = await cancelWarChallenge(supabase, {
        challengeId: String(req.params.challengeId || "").trim(),
        userId: uid,
      });
      if (!result.ok) {
        return res.status(result.status).json({ success: false, error: result.error });
      }
      return res.json({
        success: true,
        message: "تم إلغاء التحدي بنجاح.",
      });
    } catch (error: any) {
      console.error("[POST /api/war-challenges/:challengeId/cancel] error:", error);
      return res.status(500).json({
        success: false,
        error: error?.message || "تعذر إلغاء التحدي حالياً.",
      });
    }
  });

  // Player: force server-side refresh of verified spend snapshots during ongoing wars
  app.post("/api/war-challenges/:challengeId/sync", requireAuth, warChallengeLimiter, async (req: AuthRequest, res) => {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    try {
      const uid = req.user?.uid;
      const result = await listWarChallenges(supabase, uid);
      if (!result.ok) {
        return res.status(result.status).json({ success: false, error: result.error });
      }
      return res.json({
        success: true,
        challenges: result.challenges,
        myCooldownEndsAt: result.myCooldownEndsAt,
        myActiveChallengeId: result.myActiveChallengeId,
      });
    } catch (error: any) {
      console.error("[POST /api/war-challenges/:challengeId/sync] error:", error);
      return res.status(500).json({
        success: false,
        error: error?.message || "تعذر تحديث بيانات الاستهلاك.",
      });
    }
  });

  // Player: claim 50% prize pool strictly once after war finishes
  app.post("/api/war-challenges/:challengeId/claim", requireAuth, warChallengeLimiter, async (req: AuthRequest, res) => {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    try {
      const uid = req.user?.uid;
      if (!uid) {
        return res.status(401).json({ success: false, error: "يجب تسجيل الدخول أولاً لاستلام الجائزة." });
      }
      const result = await claimWarChallengePrize(supabase, {
        challengeId: String(req.params.challengeId || "").trim(),
        userId: uid,
      });
      if (!result.ok) {
        return res.status(result.status).json({ success: false, error: result.error });
      }
      return res.json({
        success: true,
        prizeGems: result.prizeGems,
        newGems: result.newGems,
        challenge: result.challenge,
        message: `تمت إضافة ${result.prizeGems.toLocaleString("en-US")} جوهرة إلى رصيدك!`,
      });
    } catch (error: any) {
      console.error("[POST /api/war-challenges/:challengeId/claim] error:", error);
      return res.status(500).json({
        success: false,
        error: error?.message || "تعذر استلام جائزة الحرب حالياً.",
      });
    }
  });

  // API Route: Database User Profile Sync & Fetch (Targeting Supabase public.users)
  app.get("/api/db/user", requireAuth, async (req: AuthRequest, res) => {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    try {
      const uid = req.user?.uid;
      if (!uid) {
        return res.status(401).json({ success: false, error: "Unauthorized: Missing user UID" });
      }
      const { data: row, error } = await supabase
        .from("users")
        .select("*")
        .eq("id", uid)
        .maybeSingle();

      if (error) {
        console.error("[Supabase Server Fetch Error]:", error);
        return res.status(500).json({
          success: false,
          error: error.message || "Failed to fetch user from Supabase",
        });
      }

      if (!row) {
        return res.status(404).json({
          success: false,
          code: "USER_DELETED",
          accountDeleted: true,
          error: "تم حذف هذا الحساب من قاعدة البيانات. يرجى تسجيل الدخول مجدداً.",
        });
      }

      const rawData = row.data && typeof row.data === "object" ? { ...(row.data as Record<string, any>) } : {};
      for (const secretKey of ["currentSessionId", "currentDeviceId", "sessionStatus", "fulfilledPaymentIds", "push_subscription"]) {
        delete rawData[secretKey];
      }

      const userPayload = {
        ...rawData,
        id: row.id,
        userId: row.id,
        username: rawData.username || row.name || "",
        email: rawData.email || row.email || "",
        avatar: rawData.avatar || row.avatar || "⚓",
        gold: typeof row.data?.gold === "number" ? Math.max(0, Math.round(row.data.gold)) : Math.max(0, Number(row.gold || 0)),
        gems: typeof row.data?.gems === "number" ? Math.max(0, Math.round(row.data.gems)) : Math.max(0, Number(row.gems || 0)),
        updatedAt: rawData.updatedAt || row.updated_at,
      };

      res.json({ success: true, user: userPayload });
    } catch (error: any) {
      console.error("Failed to fetch user from Supabase:", error);
      res.status(500).json({
        success: false,
        error: error.message || "Failed to fetch user from Supabase",
      });
    }
  });

  app.post("/api/db/user/sync", requireAuth, async (req: AuthRequest, res) => {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    try {
      const uid = req.user?.uid;
      if (!uid) {
        return res.status(401).json({ success: false, error: "Unauthorized: Missing user UID" });
      }

      const { username, avatar, server, playerData } = req.body || {};

      // Reject attempts to arbitrarily mutate protected balances/level/permissions via this endpoint
      if (
        req.body?.gold !== undefined ||
        req.body?.gems !== undefined ||
        req.body?.redGems !== undefined ||
        req.body?.exp !== undefined ||
        req.body?.level !== undefined ||
        req.body?.role !== undefined ||
        req.body?.isAdmin !== undefined ||
        req.body?.fulfilledPaymentIds !== undefined ||
        req.body?.claimedEventIds !== undefined
      ) {
        return res.status(403).json({
          success: false,
          code: "PROTECTED_FIELDS_REJECTED",
          error: "لا يُسمح بتعديل الذهب أو الجواهر أو المستوى أو الصلاحيات مباشرة من الواجهة.",
        });
      }

      const { data: existingRow, error: readErr } = await supabase
        .from("users")
        .select("*")
        .eq("id", uid)
        .maybeSingle();

      if (readErr) {
        console.error("[Supabase Server Read Error]:", readErr);
        return res.status(500).json({
          success: false,
          error: readErr.message || "Failed to read user from Supabase",
        });
      }

      if (!existingRow) {
        return res.status(404).json({
          success: false,
          code: "USER_DELETED",
          accountDeleted: true,
          error: "تم حذف هذا الحساب من قاعدة البيانات ولا يمكن مزامنته أو إعادة إنشائه.",
        });
      }

      const existingData =
        existingRow.data && typeof existingRow.data === "object" ? existingRow.data : {};
      const existingPlayerData =
        existingData.playerData && typeof existingData.playerData === "object" && !Array.isArray(existingData.playerData)
          ? existingData.playerData
          : {};
      const nowIso = new Date().toISOString();

      // Monotonic high-water mark: a late/stale sync can NEVER lower building levels
      // persisted in Supabase (top-level or nested playerData).
      const authoritativeShipTowerLevel = resolveMonotonicBuildingLevel(
        existingData.shipTowerLevel,
        existingPlayerData.shipTowerLevel,
        1
      );
      const authoritativeFishStorageLevel = resolveMonotonicBuildingLevel(
        existingData.fishStorageLevel,
        existingPlayerData.fishStorageLevel,
        1
      );

      const mergedData: Record<string, any> = {
        ...existingData,
        shipTowerLevel: authoritativeShipTowerLevel,
        fishStorageLevel: authoritativeFishStorageLevel,
        userId: uid,
        updatedAt: nowIso,
      };
      if (typeof username === "string" && username.trim()) {
        mergedData.username = username.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 60);
      }
      if (typeof avatar === "string" && avatar.trim()) {
        const cleanAvatar = avatar.trim().slice(0, 300);
        if (
          !cleanAvatar.toLowerCase().startsWith("javascript:") &&
          !cleanAvatar.toLowerCase().startsWith("data:")
        ) {
          mergedData.avatar = cleanAvatar;
        }
      }
      if (typeof server === "string" && server.trim()) {
        mergedData.server = server.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 40);
      }
      if (playerData && typeof playerData === "object" && !Array.isArray(playerData)) {
        const sanitizedPlayerData: Record<string, any> = {
          ...existingPlayerData,
        };
        for (const [k, v] of Object.entries(playerData)) {
          if (PROTECTED_USER_DATA_FIELDS.has(k)) continue;
          if (k === "__proto__" || k === "constructor" || k === "prototype") continue;
          sanitizedPlayerData[k] = v;
        }
        // Keep nested building levels aligned monotonically with top-level authoritative values
        sanitizedPlayerData.shipTowerLevel = authoritativeShipTowerLevel;
        sanitizedPlayerData.fishStorageLevel = authoritativeFishStorageLevel;
        mergedData.playerData = sanitizedPlayerData;
      }

      const updateRow = {
        name: String(mergedData.username || existingRow.name || "قبطان"),
        avatar: String(mergedData.avatar || existingRow.avatar || "⚓"),
        data: mergedData,
        updated_at: nowIso,
      };

      const { data: savedRow, error: writeErr } = await supabase
        .from("users")
        .update(updateRow)
        .eq("id", uid)
        .select("id, name, avatar, gold, gems, level, updated_at, data")
        .maybeSingle();

      if (writeErr) {
        console.error("[Supabase Server Sync Error]:", writeErr);
        return res.status(500).json({
          success: false,
          error: writeErr.message || "Failed to sync user with Supabase",
        });
      }

      if (!savedRow) {
        return res.status(404).json({
          success: false,
          code: "USER_DELETED",
          accountDeleted: true,
          error: "تم حذف هذا الحساب من قاعدة البيانات أثناء المزامنة.",
        });
      }

      const safeSavedData =
        savedRow.data && typeof savedRow.data === "object"
          ? { ...(savedRow.data as Record<string, any>) }
          : {};
      for (const secretKey of ["currentSessionId", "currentDeviceId", "sessionStatus", "fulfilledPaymentIds", "push_subscription"]) {
        delete safeSavedData[secretKey];
      }

      res.json({ success: true, user: safeSavedData });
    } catch (error: any) {
      console.error("Failed to sync user with Supabase:", error);
      res.status(500).json({
        success: false,
        error: error.message || "Failed to sync user with Supabase",
      });
    }
  });

  const progressionActionLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 30,
    keyPrefix: "progression-action",
    keyGenerator: (req) => `prog:${(req as AuthRequest).user?.uid || getClientIp(req)}`,
    message: "طلبات متكررة جداً. يرجى الانتظار قليلاً والمحاولة مجدداً.",
  });

  // API Route: Server-authoritative building upgrade (shipTower & fishStorage)
  // Handles start, complete, and skip directly against Supabase with monotonic level guards.
  app.post("/api/db/building/upgrade", requireAuth, progressionActionLimiter, async (req: AuthRequest, res) => {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    try {
      const uid = req.user?.uid;
      if (!uid) {
        return res.status(401).json({ success: false, error: "Unauthorized: Missing user UID" });
      }

      const building = String(req.body?.building || "");
      const action = String(req.body?.action || "");

      if (building !== "shipTower" && building !== "fishStorage") {
        return res.status(400).json({ success: false, error: "نوع المبنى غير صالح." });
      }
      if (action !== "start" && action !== "complete" && action !== "skip") {
        return res.status(400).json({ success: false, error: "إجراء الترقية غير صالح." });
      }

      const { data: existingRow, error: readErr } = await supabase
        .from("users")
        .select("id, gold, gems, data")
        .eq("id", uid)
        .maybeSingle();

      if (readErr) {
        console.error("[Building Upgrade Read Error]:", readErr);
        return res.status(500).json({ success: false, error: readErr.message || "تعذر قراءة بيانات اللاعب." });
      }
      if (!existingRow) {
        return res.status(404).json({
          success: false,
          code: "USER_DELETED",
          accountDeleted: true,
          error: "تم حذف هذا الحساب من قاعدة البيانات.",
        });
      }

      const existingData =
        existingRow.data && typeof existingRow.data === "object" ? { ...(existingRow.data as Record<string, any>) } : {};
      const existingPlayerData =
        existingData.playerData && typeof existingData.playerData === "object" && !Array.isArray(existingData.playerData)
          ? { ...(existingData.playerData as Record<string, any>) }
          : null;

      const isShipTower = building === "shipTower";
      const levelKey = isShipTower ? "shipTowerLevel" : "fishStorageLevel";
      const upgradeKey = isShipTower ? "shipTowerUpgrade" : "fishStorageUpgrade";

      const currentLevel = resolveMonotonicBuildingLevel(
        existingData[levelKey],
        existingPlayerData?.[levelKey],
        1
      );
      const activeUpgrade =
        existingData[upgradeKey] &&
        typeof existingData[upgradeKey] === "object" &&
        typeof existingData[upgradeKey].targetLevel === "number" &&
        typeof existingData[upgradeKey].endTime === "number"
          ? existingData[upgradeKey]
          : null;

      const currentGold =
        typeof existingData.gold === "number" && Number.isFinite(existingData.gold)
          ? Math.max(0, Math.round(existingData.gold))
          : Math.max(0, Math.round(Number(existingRow.gold || 0)));
      const currentGems =
        typeof existingData.gems === "number" && Number.isFinite(existingData.gems)
          ? Math.max(0, Math.round(existingData.gems))
          : Math.max(0, Math.round(Number(existingRow.gems || 0)));

      let nextGold = currentGold;
      let nextGems = currentGems;
      let nextLevel = currentLevel;
      let nextUpgrade: Record<string, any> | null = activeUpgrade;
      const now = Date.now();

      if (action === "start") {
        if (currentLevel >= MAX_BUILDING_LEVEL) {
          return res.status(400).json({
            success: false,
            code: "MAX_LEVEL_REACHED",
            error: `لقد وصل هذا المبنى بالفعل إلى أقصى مستوى (${MAX_BUILDING_LEVEL}).`,
          });
        }
        if (activeUpgrade) {
          return res.status(409).json({
            success: false,
            code: "UPGRADE_ALREADY_ACTIVE",
            error: `هناك ترقية جارية بالفعل إلى المستوى ${activeUpgrade.targetLevel}.`,
          });
        }
        const targetLevel = currentLevel + 1;
        const costGold = isShipTower
          ? getShipHouseUpgradeCost(targetLevel)
          : getFishHouseUpgradeCost(targetLevel);
        if (currentGold < costGold) {
          return res.status(400).json({
            success: false,
            code: "INSUFFICIENT_GOLD",
            error: `الذهب غير كافٍ! تحتاج إلى ${costGold.toLocaleString("en-US")} ذهب للترقية إلى المستوى ${targetLevel}.`,
          });
        }
        const durationMs = isShipTower
          ? getShipHouseUpgradeDurationMs(targetLevel)
          : getFishHouseUpgradeDurationMs(targetLevel);
        nextGold = Math.max(0, currentGold - costGold);
        nextUpgrade = {
          targetLevel,
          startTime: now,
          endTime: now + durationMs,
          durationMs,
        };
      } else if (action === "complete") {
        if (!activeUpgrade) {
          return res.json({
            success: true,
            alreadyCompleted: true,
            building,
            level: currentLevel,
            upgrade: null,
            gold: currentGold,
            gems: currentGems,
          });
        }
        if (now + 2000 < activeUpgrade.endTime) {
          return res.status(400).json({
            success: false,
            code: "UPGRADE_NOT_READY",
            error: "لم ينتهِ وقت الترقية بعد.",
          });
        }
        // Strictly monotonic: never lower building level
        nextLevel = Math.max(currentLevel, clampBuildingLevel(activeUpgrade.targetLevel, currentLevel));
        nextUpgrade = null;
      } else if (action === "skip") {
        if (!activeUpgrade) {
          return res.status(400).json({
            success: false,
            code: "NO_ACTIVE_UPGRADE",
            error: "لا توجد ترقية جارية لتخطي وقتها.",
          });
        }
        const targetLevel = Math.max(currentLevel, clampBuildingLevel(activeUpgrade.targetLevel, currentLevel));
        const costGems = isShipTower
          ? getShipHouseSkipGemCost(targetLevel)
          : getFishHouseSkipGemCost(targetLevel);
        if (currentGems < costGems) {
          return res.status(400).json({
            success: false,
            code: "INSUFFICIENT_GEMS",
            error: `الجواهر غير كافية! تحتاج إلى ${costGems.toLocaleString("en-US")} جوهرة لتخطي الوقت.`,
          });
        }
        nextGems = Math.max(0, currentGems - costGems);
        nextLevel = targetLevel;
        nextUpgrade = null;
      }

      const nowIso = new Date().toISOString();
      const updatedData: Record<string, any> = {
        ...existingData,
        gold: nextGold,
        gems: nextGems,
        [levelKey]: Math.max(currentLevel, nextLevel),
        [upgradeKey]: nextUpgrade,
        updatedAt: nowIso,
      };
      if (existingPlayerData) {
        existingPlayerData[levelKey] = Math.max(currentLevel, nextLevel);
        updatedData.playerData = existingPlayerData;
      }

      const { error: writeErr } = await supabase
        .from("users")
        .update({
          gold: nextGold,
          gems: nextGems,
          data: updatedData,
          updated_at: nowIso,
        })
        .eq("id", uid);

      if (writeErr) {
        console.error("[Building Upgrade Write Error]:", writeErr);
        return res.status(500).json({ success: false, error: writeErr.message || "تعذر حفظ ترقية المبنى." });
      }

      return res.json({
        success: true,
        building,
        level: updatedData[levelKey],
        upgrade: nextUpgrade,
        gold: nextGold,
        gems: nextGems,
      });
    } catch (error: any) {
      console.error("Building upgrade endpoint error:", error);
      return res.status(500).json({
        success: false,
        error: error?.message || "تعذر تنفيذ ترقية المبنى.",
      });
    }
  });

  // API Route: Server-authoritative ship/submarine purchase
  // Verifies canonical price, shipTowerLevel requirement, and 3/3 max owned cap directly in Supabase.
  app.post("/api/db/ship/purchase", requireAuth, progressionActionLimiter, async (req: AuthRequest, res) => {
    const supabase = requireSupabase(res);
    if (!supabase) return;

    try {
      const uid = req.user?.uid;
      if (!uid) {
        return res.status(401).json({ success: false, error: "Unauthorized: Missing user UID" });
      }

      const rawSpecLevel = Number(req.body?.specLevel);
      const shipId = typeof req.body?.shipId === "string" ? req.body.shipId.trim() : "";

      if (!Number.isSafeInteger(rawSpecLevel) || !shipId || shipId.length > 64) {
        return res.status(400).json({ success: false, error: "بيانات شراء السفينة غير صالحة." });
      }

      const spec = getPurchasableShipSpec(rawSpecLevel);
      if (!spec) {
        return res.status(400).json({
          success: false,
          code: "INVALID_SHIP_SPEC",
          error: "هذا النوع من السفن غير متاح للشراء المباشر.",
        });
      }

      const { data: existingRow, error: readErr } = await supabase
        .from("users")
        .select("id, gold, data")
        .eq("id", uid)
        .maybeSingle();

      if (readErr) {
        console.error("[Ship Purchase Read Error]:", readErr);
        return res.status(500).json({ success: false, error: readErr.message || "تعذر قراءة بيانات اللاعب." });
      }
      if (!existingRow) {
        return res.status(404).json({
          success: false,
          code: "USER_DELETED",
          accountDeleted: true,
          error: "تم حذف هذا الحساب من قاعدة البيانات.",
        });
      }

      const existingData =
        existingRow.data && typeof existingRow.data === "object" ? { ...(existingRow.data as Record<string, any>) } : {};
      const existingPlayerData =
        existingData.playerData && typeof existingData.playerData === "object" && !Array.isArray(existingData.playerData)
          ? existingData.playerData
          : {};

      const dbTowerLevel = resolveMonotonicBuildingLevel(
        existingData.shipTowerLevel,
        existingPlayerData.shipTowerLevel,
        1
      );
      const requiredTowerLevel = getRequiredTowerLevelForShip(spec.level);

      if (dbTowerLevel < requiredTowerLevel) {
        return res.status(400).json({
          success: false,
          code: "TOWER_LEVEL_REQUIRED",
          requiredTowerLevel,
          currentTowerLevel: dbTowerLevel,
          error: isSubmarineLevel(spec.level)
            ? "⚠️ لا يمكنك شراء الغواصة الأسطورية! يجب أولاً ترقية بيت السفن إلى المستوى 30."
            : `⚠️ لا يمكنك شراء هذه السفينة! يجب أولاً ترقية بيت السفن إلى المستوى ${requiredTowerLevel}.`,
        });
      }

      const liveShips: any[] = Array.isArray(existingData.ships) ? existingData.ships : [];
      const targetShipIndex = liveShips.findIndex((s) => s && s.id === shipId);
      if (targetShipIndex === -1) {
        return res.status(400).json({
          success: false,
          code: "INVALID_SHIP_SLOT",
          error: "خانة السفينة المحددة غير موجودة.",
        });
      }

      const ownedCount = countOwnedShipsBySpec(liveShips, spec.level);
      if (ownedCount >= MAX_OWNED_PER_SHIP_TYPE) {
        return res.status(400).json({
          success: false,
          code: "MAX_OWNED_REACHED",
          error: `⚠️ وصلت إلى الحد الأقصى المملوك من هذا النوع (${MAX_OWNED_PER_SHIP_TYPE}/${MAX_OWNED_PER_SHIP_TYPE}).`,
        });
      }

      const currentGold =
        typeof existingData.gold === "number" && Number.isFinite(existingData.gold)
          ? Math.max(0, Math.round(existingData.gold))
          : Math.max(0, Math.round(Number(existingRow.gold || 0)));

      if (currentGold < spec.price) {
        return res.status(400).json({
          success: false,
          code: "INSUFFICIENT_GOLD",
          error: `⚠️ الذهب غير كافٍ! تحتاج إلى ${spec.price.toLocaleString("en-US")} ذهب لشراء هذه السفينة.`,
        });
      }

      const nextGold = Math.max(0, currentGold - spec.price);
      const updatedShips = liveShips.map((s, idx) => {
        if (idx !== targetShipIndex) return s;
        return {
          ...s,
          name: spec.name,
          level: spec.level,
          hook: spec.hook,
          cargo: spec.cargo,
          maxHeart: spec.cargo,
          heart: spec.cargo,
          energySyncedToCargo: true,
          durationStr: spec.durationStr,
          power: spec.power,
          armor: spec.armor,
          fishTypes: spec.fishTypes,
          imgEmoji: spec.emoji,
          exists: true,
          status: s.exists ? s.status : "docked",
          scaleX: 1,
          moving: false,
          crewPower: 0,
          assignedCrew: [],
          autoFishingPaused: false,
          upgradeFailStreak: 0,
          isCargoShip: false,
          customImage: undefined,
        };
      });

      const remainingAssigned = updatedShips
        .filter((s) => s && s.exists)
        .flatMap((s) => (Array.isArray(s.assignedCrew) ? s.assignedCrew : []));
      const liveServices =
        existingData.crewServices && typeof existingData.crewServices === "object"
          ? existingData.crewServices
          : {};
      const updatedCrewServices = {
        ...liveServices,
        golden_hunter: remainingAssigned.includes("golden_hunter") || remainingAssigned.includes("gold_fisher"),
        gold_fisher: remainingAssigned.includes("golden_hunter") || remainingAssigned.includes("gold_fisher"),
        luck: remainingAssigned.includes("luck"),
        sailor: remainingAssigned.includes("sailor") || remainingAssigned.includes("sailors"),
        sailors: remainingAssigned.includes("sailor") || remainingAssigned.includes("sailors"),
        guide: remainingAssigned.includes("guide"),
        cop: remainingAssigned.includes("cop") || remainingAssigned.includes("police"),
        police: remainingAssigned.includes("cop") || remainingAssigned.includes("police"),
        thief: remainingAssigned.includes("thief"),
      };

      const nowIso = new Date().toISOString();
      const updatedData: Record<string, any> = {
        ...existingData,
        gold: nextGold,
        ships: updatedShips,
        crewServices: updatedCrewServices,
        shipTowerLevel: dbTowerLevel,
        updatedAt: nowIso,
      };

      const { error: writeErr } = await supabase
        .from("users")
        .update({
          gold: nextGold,
          data: updatedData,
          updated_at: nowIso,
        })
        .eq("id", uid);

      if (writeErr) {
        console.error("[Ship Purchase Write Error]:", writeErr);
        return res.status(500).json({ success: false, error: writeErr.message || "تعذر حفظ شراء السفينة." });
      }

      return res.json({
        success: true,
        gold: nextGold,
        ships: updatedShips,
        crewServices: updatedCrewServices,
        shipTowerLevel: dbTowerLevel,
        ownedCount: countOwnedShipsBySpec(updatedShips, spec.level),
      });
    } catch (error: any) {
      console.error("Ship purchase endpoint error:", error);
      return res.status(500).json({
        success: false,
        error: error?.message || "تعذر إتمام شراء السفينة.",
      });
    }
  });

  // API Route: Verify Player Auth Token (Server session token or Supabase Auth JWT)
  app.post("/api/auth/verify-token", verifyTokenLimiter, async (req, res) => {
    const authHeader = req.headers.authorization;
    const token =
      req.body?.token || (authHeader && authHeader.startsWith("Bearer ") ? authHeader.substring(7) : null);

    if (!token) {
      return res.status(401).json({ success: false, error: "لم يتم تقديم رمز التحقق (Token)" });
    }

    try {
      const sb = getServerSupabaseClient();
      if (!sb.ok) {
        return res.status(503).json({
          success: false,
          code: "SUPABASE_NOT_CONFIGURED",
          error: sb.error,
        });
      }

      const checkActiveUserRow = async (uid: string) => {
        const { data: userRow, error: userErr } = await sb.client
          .from("users")
          .select("id, data")
          .eq("id", uid)
          .maybeSingle();
        if (userErr) {
          return {
            ok: false as const,
            status: 500,
            body: { success: false, error: "تعذر التحقق من حالة الحساب في قاعدة البيانات." },
          };
        }
        if (!userRow) {
          return {
            ok: false as const,
            status: 401,
            body: {
              success: false,
              code: "USER_DELETED",
              accountDeleted: true,
              error: "تم حذف هذا الحساب من قاعدة البيانات. يرجى تسجيل الدخول مجدداً.",
            },
          };
        }
        const rowData = userRow.data && typeof userRow.data === "object" ? userRow.data : {};
        if (rowData.sessionStatus === "EXPIRED") {
          return {
            ok: false as const,
            status: 401,
            body: {
              success: false,
              code: "SESSION_EXPIRED",
              error: "انتهت صلاحية الجلسة أو تم تسجيل الدخول من جهاز آخر.",
            },
          };
        }
        return { ok: true as const };
      };

      if (token.startsWith("usr.")) {
        const verified = verifyPlayerSessionToken(token);
        if (!verified) {
          return res.status(401).json({ success: false, error: "انتهت صلاحية رمز جلسة اللاعب" });
        }
        const rowCheck = await checkActiveUserRow(verified.uid);
        if (!rowCheck.ok) {
          return res.status(rowCheck.status).json(rowCheck.body);
        }
        return res.json({
          success: true,
          valid: true,
          user: {
            uid: verified.uid,
            email: verified.email,
            name: verified.name,
          },
        });
      }

      if (token.startsWith("g_session_")) {
        return res.status(401).json({
          success: false,
          code: "INVALID_SESSION_TOKEN",
          error: "رمز الجلسة غير موثق أو منتهي الصلاحية. يرجى تسجيل الدخول مجدداً.",
        });
      }

      const { data, error } = await sb.client.auth.getUser(token);
      if (!error && data?.user) {
        const rowCheck = await checkActiveUserRow(data.user.id);
        if (!rowCheck.ok) {
          return res.status(rowCheck.status).json(rowCheck.body);
        }
        return res.json({
          success: true,
          valid: true,
          user: {
            uid: data.user.id,
            email: data.user.email,
            name: data.user.user_metadata?.full_name || data.user.user_metadata?.name,
            avatar: data.user.user_metadata?.avatar_url,
          },
        });
      }

      return res.status(401).json({ success: false, error: "رمز التحقق غير صالح أو منتهي الصلاحية" });
    } catch (err: any) {
      console.error("Token verification error:", err);
      return res.status(401).json({ success: false, error: "رمز التحقق غير صالح أو تالف" });
    }
  });

  // API Route: Logout current session
  app.post("/api/auth/logout", async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      const token =
        req.body?.token || (authHeader && authHeader.startsWith("Bearer ") ? authHeader.substring(7) : null);
      const userId = req.body?.userId;

      console.log(
        `[AUTH] User session logged out: userId=${userId || "unknown"}, token=${token ? token.slice(0, 10) + "..." : "none"}`
      );

      return res.json({
        success: true,
        message: "تم إنهاء الجلسة بنجاح مع الاحتفاظ بكافة بيانات الحساب والتقدم في قاعدة البيانات.",
      });
    } catch (err: any) {
      console.error("Logout API error:", err);
      return res.status(500).json({ success: false, error: "فشل معالجة تسجيل الخروج على السيرفر" });
    }
  });

  // API Route: Delete Account Permanently (authenticated; operates strictly on the caller's own UID)
  app.post(
    "/api/auth/delete-account",
    deleteAccountLimiter,
    requireAuth,
    async (req: AuthRequest, res) => {
      try {
        const uid = req.user?.uid;
        if (!uid) {
          return res.status(401).json({ success: false, error: "يجب تسجيل الدخول أولاً لحذف الحساب." });
        }

        console.log(`[AUTH] Permanent account deletion requested by authenticated user: userId=${uid}`);

        let deletedFromServer = false;
        const serverSupabaseResult = getServerSupabaseClient();
        if (serverSupabaseResult.ok) {
          const serverSupabase = serverSupabaseResult.client;
          const { error: deleteErr } = await serverSupabase.from("users").delete().eq("id", uid);
          if (deleteErr) {
            console.warn("[AUTH] Server Supabase delete by UID warning:", deleteErr);
          } else {
            deletedFromServer = true;
          }

          const verifiedEmail = String(req.user?.email || "").toLowerCase().trim();
          if (verifiedEmail) {
            const { error: emailDeleteErr } = await serverSupabase
              .from("users")
              .delete()
              .eq("email", verifiedEmail);
            if (emailDeleteErr) {
              console.warn("[AUTH] Server Supabase residual email delete warning:", emailDeleteErr);
            }
          }
        }

        return res.json({
          success: true,
          deletedFromServer,
          message: "تم استلام وتأكيد طلب حذف الحساب نهائياً من قاعدة بيانات السيرفر والقوائم العالمية.",
        });
      } catch (err: any) {
        console.error("Delete account API error:", err);
        return res.status(500).json({ success: false, error: "فشل معالجة حذف الحساب على السيرفر" });
      }
    }
  );

  // API Route: Get Google OAuth Authorization URL (with HMAC-signed CSRF state)
  app.get("/api/auth/google/url", oauthLimiter, (req, res) => {
    const client_id = process.env.GOOGLE_CLIENT_ID || process.env.CLIENT_ID;

    if (!client_id) {
      return res.status(500).json({
        success: false,
        error: "لم يتم تكوين GOOGLE_CLIENT_ID في متغيرات البيئة. يرجى تهيئته عبر إعدادات الخادم.",
      });
    }

    let origin = (process.env.APP_URL || "").trim().replace(/\/+$/, "");
    if (!origin && req.get("host")) {
      const proto = req.headers["x-forwarded-proto"] === "https" || req.protocol === "https" ? "https" : "http";
      origin = `${proto}://${req.get("host")}`;
    }
    const redirectUri = `${origin}/auth/google/callback`;
    const state = issueOAuthStateToken(origin);

    const params = new URLSearchParams({
      client_id: client_id,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "openid email profile",
      prompt: "select_account",
      state,
    });

    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
    return res.json({ success: true, url: authUrl });
  });

  // Google OAuth callback endpoint (verifies CSRF state and restricts postMessage target origin)
  app.get("/auth/google/callback", oauthLimiter, async (req, res) => {
    const { code, state } = req.query;
    if (typeof code !== "string" || !code.trim()) {
      return res.status(400).send("No authorization code provided by Google.");
    }

    const verifiedState = typeof state === "string" ? verifyOAuthStateToken(state) : null;
    if (!verifiedState) {
      return res.status(400).send("Invalid or expired OAuth state parameter.");
    }

    try {
      const client_id = process.env.GOOGLE_CLIENT_ID || process.env.CLIENT_ID;
      const client_secret = process.env.GOOGLE_CLIENT_SECRET || process.env.CLIENT_SECRET;

      if (!client_id || !client_secret) {
        throw new Error("Missing Google OAuth credentials (CLIENT_ID or CLIENT_SECRET) on the server.");
      }

      const origin = verifiedState.origin;
      const redirectUri = `${origin}/auth/google/callback`;

      const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          code: code.trim(),
          client_id: client_id,
          client_secret: client_secret,
          redirect_uri: redirectUri,
          grant_type: "authorization_code",
        }),
      });

      if (!tokenResponse.ok) {
        const errText = await tokenResponse.text();
        throw new Error(`Google token exchange failed: ${errText}`);
      }

      const tokenData: any = await tokenResponse.json();
      const accessToken = tokenData.access_token;

      const userResponse = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      if (!userResponse.ok) {
        throw new Error("Failed to fetch user profile information from Google.");
      }

      const userData: any = await userResponse.json();
      const email = String(userData.email || "").trim().toLowerCase();
      const name = String(userData.name || email.split("@")[0] || "قبطان").trim();
      const avatarImg =
        typeof userData.picture === "string" && /^https?:\/\//i.test(userData.picture)
          ? userData.picture
          : "";

      const token = `oauth_${crypto.randomBytes(24).toString("base64url")}`;

      return res.send(`
        <!DOCTYPE html>
        <html lang="ar" dir="rtl">
        <head>
          <meta charset="UTF-8">
          <title>نجاح تسجيل الدخول</title>
          <style>
            body {
              font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
              background-color: #0b1329;
              color: #ffffff;
              display: flex;
              align-items: center;
              justify-content: center;
              height: 100vh;
              margin: 0;
            }
            .card {
              background: rgba(15, 23, 42, 0.95);
              border: 2px solid #ca8a04;
              border-radius: 16px;
              padding: 30px;
              text-align: center;
              max-width: 400px;
              box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
            }
            h2 { color: #facc15; margin-bottom: 10px; }
            p { color: #94a3b8; font-size: 14px; line-height: 1.6; }
            .spinner {
              border: 4px solid rgba(250, 204, 21, 0.1);
              width: 36px;
              height: 36px;
              border-radius: 50%;
              border-left-color: #facc15;
              animation: spin 1s linear infinite;
              margin: 20px auto;
            }
            @keyframes spin {
              0% { transform: rotate(0deg); }
              100% { transform: rotate(360deg); }
            }
          </style>
        </head>
        <body>
          <div class="card">
            <h2>🌊 أسطول الظلام 🌊</h2>
            <div class="spinner"></div>
            <p>تم التحقق من حساب Google الخاص بك بنجاح!</p>
            <p style="font-size: 12px; color: #64748b;">جاري مزامنة بيانات الكابتن وبدء اللعبة تلقائياً...</p>
          </div>
          <script>
            const responsePayload = {
              type: 'OAUTH_AUTH_SUCCESS',
              user: {
                email: ${safeJsonForScript(email)},
                name: ${safeJsonForScript(name)},
                avatarImg: ${safeJsonForScript(avatarImg)}
              },
              token: ${safeJsonForScript(token)}
            };
            const targetOrigin = ${safeJsonForScript(origin)};
            
            if (window.opener) {
              window.opener.postMessage(responsePayload, targetOrigin);
              window.close();
            } else {
              window.location.href = '/';
            }
          </script>
        </body>
        </html>
      `);
    } catch (err: any) {
      console.error("Callback verification failed:", err);
      const safeMsg = String(err?.message || "Unknown verification error")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
      return res.status(500).send(`
        <!DOCTYPE html>
        <html lang="ar" dir="rtl">
        <head>
          <meta charset="UTF-8">
          <title>خطأ في تسجيل الدخول</title>
          <style>
            body {
              font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
              background-color: #0b1329;
              color: #ffffff;
              display: flex;
              align-items: center;
              justify-content: center;
              height: 100vh;
              margin: 0;
            }
            .card {
              background: rgba(15, 23, 42, 0.95);
              border: 2px solid #ef4444;
              border-radius: 16px;
              padding: 30px;
              text-align: center;
              max-width: 450px;
              box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
            }
            h2 { color: #f87171; margin-bottom: 10px; }
            p { color: #94a3b8; font-size: 14px; line-height: 1.6; }
            .btn {
              background: #ef4444;
              color: white;
              border: none;
              padding: 10px 20px;
              border-radius: 20px;
              cursor: pointer;
              font-weight: bold;
              margin-top: 15px;
            }
          </style>
        </head>
        <body>
          <div class="card">
            <h2>⚠️ فشل الاتصال بحساب Google</h2>
            <p>حدث خطأ أثناء محاولة تبادل الرموز الأمنية مع Google.</p>
            <p style="background: rgba(239, 68, 68, 0.1); border: 1px solid rgba(239, 68, 68, 0.3); padding: 10px; border-radius: 8px; font-size: 12px; color: #fca5a5; word-break: break-all;">
              ${safeMsg}
            </p>
            <button class="btn" onclick="window.close()">إغلاق النافذة والمحاولة مجدداً</button>
          </div>
        </body>
        </html>
      `);
    }
  });

  // Never let any /api/* path fall through to SPA HTML
  app.all("/api/*", (req, res) => {
    res.status(404).json({
      success: false,
      error: `مسار API غير موجود: ${req.method} ${req.path}`,
    });
  });

  return app;
}
