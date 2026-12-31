import crypto from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  getSafeSupabaseDiagnostics,
  type SupabaseEnvResolution,
} from "./supabaseAdmin";
import {
  CARGO_SHIP_FISH,
  getRechargePackageById,
  type RechargePackageSpec,
} from "../data/rechargeCatalog";

export type TransferOrderStatus = "pending" | "approved" | "rejected";

export interface ManualTransferConfig {
  bankName: string;
  accountHolder: string;
  iban: string;
  accountNumber: string;
  stcPay: string;
  instructions: string;
  updatedAt: string;
}

export interface ManualTransferOrder {
  id: string;
  userId: string;
  playerName: string;
  playerEmail: string;
  packageId: string;
  packageTitle: string;
  amountSar: number;
  currency: "SAR";
  givesGems: number;
  hasCargoShips: boolean;
  referenceNumber: string;
  normalizedReference: string;
  senderName: string;
  proofNote: string;
  receiptUrl: string;
  receiptSignedUrl?: string;
  status: TransferOrderStatus;
  createdAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
  reviewNote: string;
  creditedAt: string | null;
}

export interface ReceiptImageInput {
  dataUrl: string;
  fileName?: string;
}

const TRANSFER_SETTINGS_KEY = "manual_transfer_config";
const RECEIPTS_BUCKET = "receipts";
const MAX_RECEIPT_BYTES = 4 * 1024 * 1024; // 4 MB

// In-process locks to prevent concurrent double-submission of the same reference or double-approval of the same order
const processingReferences = new Set<string>();
const processingOrderIds = new Set<string>();

interface ParsedReceiptImage {
  mimeType: string;
  ext: string;
  buffer: Buffer;
}

function verifyImageMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 12) return false;
  if (mimeType === "image/jpeg") {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === "image/png") {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }
  if (mimeType === "image/gif") {
    const header = buffer.subarray(0, 6).toString("ascii");
    return header === "GIF87a" || header === "GIF89a";
  }
  if (mimeType === "image/webp") {
    return (
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  if (mimeType === "image/bmp") {
    return buffer[0] === 0x42 && buffer[1] === 0x4d;
  }
  return false;
}

function parseAndValidateReceiptImage(
  input?: ReceiptImageInput | null
): { ok: true; value: ParsedReceiptImage | null } | { ok: false; status: number; error: string } {
  if (!input || !input.dataUrl || !String(input.dataUrl).trim()) {
    return { ok: true, value: null };
  }

  const rawDataUrl = String(input.dataUrl).trim();
  const maxBase64Chars = Math.ceil((MAX_RECEIPT_BYTES * 4) / 3) + 256;
  if (rawDataUrl.length > maxBase64Chars) {
    return {
      ok: false,
      status: 400,
      error: "حجم صورة الإيصال يتجاوز الحد الأقصى المسموح به (4 ميجابايت).",
    };
  }
  const match = rawDataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp|gif|bmp));base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) {
    return {
      ok: false,
      status: 400,
      error: "صيغة صورة الإيصال غير مدعومة. يرجى رفع صورة بصيغة JPG أو PNG أو WEBP.",
    };
  }

  const rawMime = match[1].toLowerCase();
  const mimeType = rawMime === "image/jpg" ? "image/jpeg" : rawMime;
  const extMap: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
    "image/bmp": "bmp",
  };
  const ext = extMap[mimeType] || "jpg";
  const base64Body = match[2].replace(/\s+/g, "");
  if (base64Body.length > Math.ceil((MAX_RECEIPT_BYTES * 4) / 3) + 16) {
    return {
      ok: false,
      status: 400,
      error: "حجم صورة الإيصال يتجاوز الحد الأقصى المسموح به (4 ميجابايت).",
    };
  }
  const buffer = Buffer.from(base64Body, "base64");

  if (!buffer || buffer.length === 0) {
    return { ok: false, status: 400, error: "ملف صورة الإيصال فارغ أو تالف." };
  }
  if (buffer.length > MAX_RECEIPT_BYTES) {
    return {
      ok: false,
      status: 400,
      error: "حجم صورة الإيصال يتجاوز الحد الأقصى المسموح به (4 ميجابايت).",
    };
  }
  if (!verifyImageMagicBytes(buffer, mimeType)) {
    return {
      ok: false,
      status: 400,
      error: "الملف المرفق لا يطابق صيغة صورة صالحة. يرجى اختيار لقطة شاشة أو صورة إيصال سليمة.",
    };
  }

  return { ok: true, value: { mimeType, ext, buffer } };
}

function extractReceiptObjectPath(rawReceiptUrl: string): string | null {
  const clean = String(rawReceiptUrl || "").trim();
  if (!clean) return null;

  if (!clean.startsWith("http://") && !clean.startsWith("https://")) {
    return clean.replace(/^\/+/, "").replace(/^receipts\//, "");
  }

  try {
    const parsed = new URL(clean);
    const marker = `/storage/v1/object/`;
    const idx = parsed.pathname.indexOf(marker);
    if (idx === -1) return null;
    const afterMarker = parsed.pathname.slice(idx + marker.length);
    // e.g. "public/receipts/orders/..." or "sign/receipts/orders/..." or "authenticated/receipts/orders/..."
    const bucketMarker = `/${RECEIPTS_BUCKET}/`;
    const bIdx = afterMarker.indexOf(bucketMarker);
    if (bIdx === -1) {
      if (afterMarker.startsWith(`${RECEIPTS_BUCKET}/`)) {
        return decodeURIComponent(afterMarker.slice(RECEIPTS_BUCKET.length + 1));
      }
      return null;
    }
    return decodeURIComponent(afterMarker.slice(bIdx + bucketMarker.length));
  } catch {
    return null;
  }
}

async function uploadReceiptToSupabaseStorage(
  supabase: SupabaseClient,
  params: { userId: string; orderId: string; receipt: ParsedReceiptImage }
): Promise<{ ok: true; objectPath: string; receiptUrl: string } | { ok: false; status: number; error: string }> {
  const safeUserId = params.userId.replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 64) || "player";
  const objectPath = `orders/${safeUserId}/${params.orderId}.${params.receipt.ext}`;

  const tryUpload = () =>
    supabase.storage.from(RECEIPTS_BUCKET).upload(objectPath, params.receipt.buffer, {
      contentType: params.receipt.mimeType,
      upsert: false,
    });

  let { error: uploadErr } = await tryUpload();

  if (uploadErr) {
    const errMsg = String(uploadErr.message || "").toLowerCase();
    const statusCode = Number((uploadErr as any)?.statusCode || (uploadErr as any)?.status || 0);
    const bucketMissing =
      statusCode === 404 ||
      errMsg.includes("bucket not found") ||
      errMsg.includes("does not exist");

    if (bucketMissing) {
      const { error: createErr } = await supabase.storage.createBucket(RECEIPTS_BUCKET, {
        public: false,
        fileSizeLimit: MAX_RECEIPT_BYTES,
        allowedMimeTypes: ["image/jpeg", "image/png", "image/webp", "image/gif", "image/bmp"],
      });

      if (!createErr || String(createErr.message || "").toLowerCase().includes("already exists")) {
        const retryRes = await tryUpload();
        uploadErr = retryRes.error;
      }
    }
  }

  if (uploadErr) {
    const detail = String(uploadErr.message || "").trim();
    const lower = detail.toLowerCase();
    const isPermOrBucket =
      lower.includes("bucket") ||
      lower.includes("row-level security") ||
      lower.includes("permission") ||
      lower.includes("unauthorized");
    return {
      ok: false,
      status: isPermOrBucket ? 503 : 500,
      error: isPermOrBucket
        ? `تعذر رفع صورة الإيصال إلى مخزن Supabase Storage (bucket باسم ${RECEIPTS_BUCKET}). تأكد من إنشاء bucket باسم "${RECEIPTS_BUCKET}" وضبط SUPABASE_SERVICE_ROLE_KEY (${detail}).`
        : `فشل رفع صورة الإيصال إلى الخادم: ${detail || "خطأ غير معروف"}`,
    };
  }

  const { data: publicUrlData } = supabase.storage.from(RECEIPTS_BUCKET).getPublicUrl(objectPath);
  const receiptUrl = String(publicUrlData?.publicUrl || objectPath).trim();
  return { ok: true, objectPath, receiptUrl };
}

async function attachSignedReceiptUrls(
  supabase: SupabaseClient,
  orders: ManualTransferOrder[]
): Promise<ManualTransferOrder[]> {
  const pathEntries: { order: ManualTransferOrder; objectPath: string }[] = [];
  for (const order of orders) {
    if (!order.receiptUrl) continue;
    const objectPath = extractReceiptObjectPath(order.receiptUrl);
    if (objectPath) {
      pathEntries.push({ order, objectPath });
    } else {
      order.receiptSignedUrl = order.receiptUrl;
    }
  }

  if (pathEntries.length === 0) {
    return orders;
  }

  const uniquePaths = Array.from(new Set(pathEntries.map((entry) => entry.objectPath)));
  try {
    const { data, error } = await supabase.storage
      .from(RECEIPTS_BUCKET)
      .createSignedUrls(uniquePaths, 3600);

    if (!error && Array.isArray(data)) {
      const signedMap = new Map<string, string>();
      data.forEach((item: any, idx: number) => {
        const key = String(item?.path || uniquePaths[idx] || "");
        if (key && item?.signedUrl) {
          signedMap.set(key, String(item.signedUrl));
        }
      });

      pathEntries.forEach(({ order, objectPath }) => {
        order.receiptSignedUrl = signedMap.get(objectPath) || order.receiptUrl;
      });
      return orders;
    }
  } catch (err) {
    console.warn("[ManualTransferStore] createSignedUrls fallback to receiptUrl:", err);
  }

  pathEntries.forEach(({ order }) => {
    order.receiptSignedUrl = order.receiptUrl;
  });
  return orders;
}

export function normalizeTransferReference(raw: string): string {
  const withAsciiDigits = raw
    .replace(/[\u0660-\u0669]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0));
  return withAsciiDigits.trim().replace(/\s+/g, "").toUpperCase();
}

export function getDefaultTransferConfigFromEnv(): ManualTransferConfig {
  return {
    bankName: (process.env.TRANSFER_BANK_NAME || "مصرف الراجحي (يرجى ضبط اسم البنك من الإعدادات)").trim(),
    accountHolder: (process.env.TRANSFER_ACCOUNT_HOLDER || "أسطول الظلام (يرجى ضبط اسم المستفيد)").trim(),
    iban: (process.env.TRANSFER_IBAN || "SA00 0000 0000 0000 0000 0000").trim(),
    accountNumber: (process.env.TRANSFER_ACCOUNT_NUMBER || "").trim(),
    stcPay: (process.env.TRANSFER_STC_PAY || "").trim(),
    instructions: (
      process.env.TRANSFER_INSTRUCTIONS ||
      "حوّل المبلغ المطابق تماماً للباقة إلى الحساب أعلاه، ثم أدخل رقم المرجع أو العملية وأرسل الطلب للمراجعة. يتم إضافة الجواهر أو السفن بعد التحقق من التحويل واعتماد الطلب من الإدارة."
    ).trim(),
    updatedAt: new Date().toISOString(),
  };
}

export type TransferSupabaseErrorReason =
  | "MISSING_TABLE"
  | "INVALID_API_KEY"
  | "PERMISSION_DENIED"
  | "SERVICE_ROLE_KEY_MISSING"
  | "SUPABASE_QUERY_FAILED";

function isMissingTableError(error: any, tableName?: string, httpStatus?: number): boolean {
  const code = String(error?.code || "").toUpperCase();
  const message = String(error?.message || "").toLowerCase();
  if (code === "42P01" || code === "PGRST205") return true;
  if (message.includes("could not find the table") || message.includes("schema cache")) {
    return !tableName || message.includes(tableName.toLowerCase());
  }
  if (message.includes("relation") && message.includes("does not exist")) {
    return !tableName || message.includes(tableName.toLowerCase());
  }
  if (httpStatus === 404 && (!tableName || message.includes(tableName.toLowerCase()))) {
    return true;
  }
  return false;
}

function isInvalidApiKeyError(error: any, httpStatus?: number): boolean {
  const message = String(error?.message || "").toLowerCase();
  const hint = String(error?.hint || "").toLowerCase();
  if (httpStatus === 401) return true;
  return (
    message.includes("invalid api key") ||
    message.includes("no api key found") ||
    message.includes("invalid jwt") ||
    message.includes("jwt expired") ||
    message.includes("jwterror") ||
    message.includes("signature verification failed") ||
    hint.includes("double check your supabase") ||
    hint.includes("api key")
  );
}

function isPermissionDeniedError(error: any, httpStatus?: number): boolean {
  if (isInvalidApiKeyError(error, httpStatus)) return false;
  const code = String(error?.code || "").toUpperCase();
  const message = String(error?.message || "").toLowerCase();
  return (
    httpStatus === 403 ||
    code === "42501" ||
    message.includes("permission denied") ||
    message.includes("row-level security") ||
    message.includes("insufficient_privilege") ||
    message.includes("not allowed")
  );
}

function logSupabaseTableError(
  contextLabel: string,
  tableName: string,
  error: any,
  httpStatus: number | undefined,
  statusText: string | undefined,
  reasonCode: TransferSupabaseErrorReason,
  env?: SupabaseEnvResolution
): void {
  const safeDiag = env ? getSafeSupabaseDiagnostics(env) : null;
  console.error(`[${contextLabel}] Supabase error on table "${tableName}":`, {
    reasonCode,
    httpStatus: typeof httpStatus === "number" ? httpStatus : null,
    statusText: statusText || null,
    supabaseCode: error?.code ?? null,
    supabaseMessage: error?.message ?? null,
    supabaseDetails: error?.details ?? null,
    supabaseHint: error?.hint ?? null,
    envDiagnostics: safeDiag,
  });
}

function describeSupabaseError(
  error: any,
  tableName: string,
  fallbackMessage: string,
  options?: { httpStatus?: number; env?: SupabaseEnvResolution }
): {
  status: number;
  reasonCode: TransferSupabaseErrorReason;
  message: string;
  hint: string;
  httpStatus: number | null;
} {
  const httpStatus = typeof options?.httpStatus === "number" && options.httpStatus > 0 ? options.httpStatus : null;
  const env = options?.env;
  const rawDetail = String(error?.message || error?.details || error?.code || "").trim();

  if (isMissingTableError(error, tableName, options?.httpStatus)) {
    return {
      status: 503,
      reasonCode: "MISSING_TABLE",
      httpStatus,
      message: `جدول ${tableName} غير موجود في قاعدة بيانات Supabase (${rawDetail || "42P01"}).`,
      hint: "نفّذ ملف supabase_schema.sql في Supabase SQL Editor لإنشاء الجدول وصلاحياته.",
    };
  }

  if (isInvalidApiKeyError(error, options?.httpStatus)) {
    const statusLabel = httpStatus ? `HTTP ${httpStatus}` : "HTTP 401";
    if (env && !env.hasServiceRoleKey) {
      return {
        status: 503,
        reasonCode: "SERVICE_ROLE_KEY_MISSING",
        httpStatus,
        message: `مفتاح الخدمة SUPABASE_SERVICE_ROLE_KEY غير مضبوط في بيئة الخادم، والمفتاح الاحتياطي (${env.keySource}) رفضه Supabase (${statusLabel}: ${rawDetail || "Invalid API key"}).`,
        hint: "أضف SUPABASE_SERVICE_ROLE_KEY الصحيح من لوحة Supabase (Project Settings -> API) في متغيرات بيئة الخادم ثم أعد المحاولة.",
      };
    }

    const specificHints: string[] = [];
    if (env?.hasWrappingQuotes) {
      specificHints.push("القيمة في متغير البيئة محاطة بعلامات تنصيص غير صالحة.");
    }
    if (env?.hasInternalWhitespace) {
      specificHints.push("القيمة تحتوي على مسافات أو سطر جديد داخلي.");
    }
    if (env?.keyFormat === "sb_publishable") {
      specificHints.push("المتغير SUPABASE_SERVICE_ROLE_KEY يحتوي على مفتاح publishable/anon بدلاً من مفتاح service_role السري.");
    } else if (env?.keyFormat === "jwt_malformed") {
      specificHints.push("صيغة مفتاح JWT غير مكتملة أو مقصوصة.");
    }

    const hintText =
      specificHints.length > 0
        ? specificHints.join(" ")
        : "تأكد من مطابقة SUPABASE_SERVICE_ROLE_KEY لمشروع SUPABASE_URL في إعدادات بيئة الخادم بدون علامات تنصيص.";

    return {
      status: 503,
      reasonCode: "INVALID_API_KEY",
      httpStatus,
      message: `رفض Supabase مفتاح الاتصال ${env?.keySource || "SUPABASE_SERVICE_ROLE_KEY"} (${statusLabel}: ${rawDetail || "Invalid API key"}).`,
      hint: hintText,
    };
  }

  if (isPermissionDeniedError(error, options?.httpStatus)) {
    const statusLabel = httpStatus ? `HTTP ${httpStatus}` : "42501";
    if (env && !env.hasServiceRoleKey) {
      return {
        status: 503,
        reasonCode: "SERVICE_ROLE_KEY_MISSING",
        httpStatus,
        message: `مفتاح SUPABASE_SERVICE_ROLE_KEY غير مضبوط في بيئة الخادم، وقد منع Supabase الوصول إلى جدول ${tableName} بالمفتاح العام (${statusLabel}: ${rawDetail || "permission denied"}).`,
        hint: "أضف SUPABASE_SERVICE_ROLE_KEY في بيئة الخادم أو طبّق صلاحيات الجدول في supabase_schema.sql.",
      };
    }
    return {
      status: 503,
      reasonCode: "PERMISSION_DENIED",
      httpStatus,
      message: `مفتاح الاتصال مقبول، لكن Supabase رفض الوصول إلى جدول ${tableName} بسبب الصلاحيات أو سياسات RLS (${statusLabel}: ${rawDetail || "permission denied"}).`,
      hint: `تحقق من صلاحيات GRANT وRLS على جدول ${tableName} في Supabase.`,
    };
  }

  return {
    status: httpStatus === 0 ? 503 : 500,
    reasonCode: "SUPABASE_QUERY_FAILED",
    httpStatus,
    message: rawDetail
      ? `${fallbackMessage} (${httpStatus ? `HTTP ${httpStatus}: ` : ""}${rawDetail})`
      : fallbackMessage,
    hint: "تحقق من اتصال الخادم بقاعدة بيانات Supabase ثم أعد المحاولة.",
  };
}

function stripControlChars(raw: string, maxLen: number): string {
  return String(raw || "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .trim()
    .slice(0, maxLen);
}

function sanitizeReceiptUrlForClient(raw: unknown): string {
  const clean = String(raw || "").trim();
  if (!clean) return "";
  if (clean.startsWith("https://") || clean.startsWith("http://")) {
    try {
      const parsed = new URL(clean);
      return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : "";
    } catch {
      return "";
    }
  }
  if (/^[a-zA-Z0-9_./-]+$/.test(clean) && !clean.includes("..")) {
    return clean;
  }
  return "";
}

function isValidOrderId(raw: string): boolean {
  const id = String(raw || "").trim();
  return id.length >= 4 && id.length <= 128 && /^[A-Za-z0-9_-]+$/.test(id);
}

function mapSupabaseRowToOrder(row: any): ManualTransferOrder {
  const pkg = getRechargePackageById(String(row.package_id || ""));
  return {
    id: String(row.id),
    userId: String(row.user_id),
    playerName: String(row.player_name || ""),
    playerEmail: String(row.player_email || ""),
    packageId: String(row.package_id),
    packageTitle: String(row.package_title || pkg?.title || row.package_id),
    amountSar: Number(row.amount_sar ?? pkg?.price ?? 0),
    currency: "SAR",
    givesGems: Number(row.gives_gems ?? pkg?.givesGems ?? 0),
    hasCargoShips: Boolean(row.has_cargo_ships ?? (pkg?.givesCargoShips && pkg.givesCargoShips.length > 0)),
    referenceNumber: String(row.reference_number || ""),
    normalizedReference: String(row.normalized_reference || ""),
    senderName: String(row.sender_name || ""),
    proofNote: String(row.proof_note || ""),
    receiptUrl: sanitizeReceiptUrlForClient(row.receipt_url),
    status: (row.status === "approved" || row.status === "rejected" ? row.status : "pending") as TransferOrderStatus,
    createdAt: String(row.created_at || new Date().toISOString()),
    reviewedAt: row.reviewed_at ? String(row.reviewed_at) : null,
    reviewedBy: row.reviewed_by ? String(row.reviewed_by) : null,
    reviewNote: String(row.review_note || ""),
    creditedAt: row.credited_at ? String(row.credited_at) : null,
  };
}

// Strict column-to-column mapping matching supabase_schema.sql manual_transfer_orders
function mapNewPendingOrderToSupabaseInsertRow(order: ManualTransferOrder) {
  const row: Record<string, any> = {
    id: order.id,
    user_id: order.userId,
    player_name: order.playerName,
    player_email: order.playerEmail,
    package_id: order.packageId,
    package_title: order.packageTitle,
    amount_sar: Number(order.amountSar.toFixed(2)),
    currency: order.currency,
    gives_gems: Math.max(0, Math.round(order.givesGems)),
    has_cargo_ships: Boolean(order.hasCargoShips),
    reference_number: order.referenceNumber,
    normalized_reference: order.normalizedReference,
    sender_name: order.senderName,
    proof_note: order.proofNote,
    status: "pending" as const,
    created_at: order.createdAt,
    review_note: "",
  };
  if (order.receiptUrl) {
    row.receipt_url = order.receiptUrl;
  }
  return row;
}

export async function getTransferConfig(
  supabase: SupabaseClient,
  env?: SupabaseEnvResolution
): Promise<ManualTransferConfig> {
  const envDefaults = getDefaultTransferConfigFromEnv();
  const {
    data,
    error,
    status: httpStatus,
    statusText,
  } = await supabase
    .from("app_settings")
    .select("value, updated_at")
    .eq("key", TRANSFER_SETTINGS_KEY)
    .maybeSingle();

  if (error) {
    const diag = describeSupabaseError(error, "app_settings", "تعذر قراءة بيانات التحويل من Supabase.", {
      httpStatus,
      env,
    });
    logSupabaseTableError(
      "ManualTransferStore.getTransferConfig",
      "app_settings",
      error,
      httpStatus,
      statusText,
      diag.reasonCode,
      env
    );

    if (diag.reasonCode === "MISSING_TABLE") {
      // Return env defaults when app_settings table is not yet initialized, while logging the real Supabase error above
      console.warn("[ManualTransferStore] Table app_settings not found in Supabase; falling back to env defaults.");
      return envDefaults;
    }

    const err = new Error(diag.message);
    (err as any).statusCode = diag.status;
    (err as any).reasonCode = diag.reasonCode;
    (err as any).hint = diag.hint;
    (err as any).supabaseHttpStatus = diag.httpStatus;
    (err as any).keyMode = env?.keyType || "unknown";
    throw err;
  }

  if (env && !env.hasServiceRoleKey) {
    console.warn(
      "[ManualTransferStore.getTransferConfig] SUPABASE_SERVICE_ROLE_KEY is not set; app_settings was read via fallback anon key."
    );
  }

  if (data?.value && typeof data.value === "object") {
    const val = data.value as Partial<ManualTransferConfig>;
    return {
      bankName: String(val.bankName ?? envDefaults.bankName).trim(),
      accountHolder: String(val.accountHolder ?? envDefaults.accountHolder).trim(),
      iban: String(val.iban ?? envDefaults.iban).trim(),
      accountNumber: String(val.accountNumber ?? envDefaults.accountNumber).trim(),
      stcPay: String(val.stcPay ?? envDefaults.stcPay).trim(),
      instructions: String(val.instructions ?? envDefaults.instructions).trim(),
      updatedAt: String(data.updated_at || val.updatedAt || envDefaults.updatedAt),
    };
  }

  return envDefaults;
}

export async function saveTransferConfig(
  supabase: SupabaseClient,
  nextConfig: Omit<ManualTransferConfig, "updatedAt">,
  env?: SupabaseEnvResolution
): Promise<ManualTransferConfig> {
  const sanitized: ManualTransferConfig = {
    bankName: nextConfig.bankName.trim().slice(0, 120),
    accountHolder: nextConfig.accountHolder.trim().slice(0, 120),
    iban: nextConfig.iban.trim().slice(0, 64),
    accountNumber: nextConfig.accountNumber.trim().slice(0, 64),
    stcPay: nextConfig.stcPay.trim().slice(0, 64),
    instructions: nextConfig.instructions.trim().slice(0, 600),
    updatedAt: new Date().toISOString(),
  };

  const {
    error,
    status: httpStatus,
    statusText,
  } = await supabase
    .from("app_settings")
    .upsert(
      {
        key: TRANSFER_SETTINGS_KEY,
        value: sanitized,
        updated_at: sanitized.updatedAt,
      },
      { onConflict: "key" }
    );

  if (error) {
    const diag = describeSupabaseError(error, "app_settings", "تعذر حفظ بيانات التحويل المباشر في Supabase.", {
      httpStatus,
      env,
    });
    logSupabaseTableError(
      "ManualTransferStore.saveTransferConfig",
      "app_settings",
      error,
      httpStatus,
      statusText,
      diag.reasonCode,
      env
    );
    const err = new Error(diag.message);
    (err as any).statusCode = diag.status;
    (err as any).reasonCode = diag.reasonCode;
    (err as any).hint = diag.hint;
    (err as any).supabaseHttpStatus = diag.httpStatus;
    (err as any).keyMode = env?.keyType || "unknown";
    throw err;
  }

  return sanitized;
}

export async function createPendingTransferOrder(
  supabase: SupabaseClient,
  input: {
    userId: string;
    playerName: string;
    playerEmail: string;
    packageId: string;
    referenceNumber: string;
    senderName: string;
    proofNote: string;
    receiptImage?: ReceiptImageInput | null;
  }
): Promise<{ ok: true; order: ManualTransferOrder } | { ok: false; status: number; error: string }> {
  const pkg = getRechargePackageById(input.packageId);
  if (!pkg) {
    return { ok: false, status: 400, error: "الباقة المطلوبة غير موجودة في كتالوج المتجر." };
  }
  if (pkg.price <= 0) {
    return { ok: false, status: 400, error: "هذه الباقة مجانية ولا تحتاج إلى طلب تحويل." };
  }

  const parsedReceiptRes = parseAndValidateReceiptImage(input.receiptImage);
  if (!parsedReceiptRes.ok) {
    return { ok: false, status: parsedReceiptRes.status, error: parsedReceiptRes.error };
  }
  const parsedReceipt = parsedReceiptRes.value;
  if (!parsedReceipt) {
    return {
      ok: false,
      status: 400,
      error: "صورة إيصال التحويل مطلوبة لإرسال الطلب.",
    };
  }

  const trimmedRef = input.referenceNumber.trim();
  const hasExplicitRef = trimmedRef.length > 0;
  const normalizedRef = hasExplicitRef ? normalizeTransferReference(trimmedRef) : "";

  if (hasExplicitRef) {
    if (normalizedRef.length < 4 || normalizedRef.length > 80) {
      return {
        ok: false,
        status: 400,
        error: "رقم المرجع / العملية يجب أن يكون بين 4 و 80 حرفاً أو رقماً.",
      };
    }
    if (!/^[A-Z0-9._:/-]+$/.test(normalizedRef)) {
      return {
        ok: false,
        status: 400,
        error: "رقم المرجع يحتوي على رموز غير صالحة. استخدم الأرقام الإنجليزية والحروف والشرطات فقط.",
      };
    }

    if (processingReferences.has(normalizedRef)) {
      return {
        ok: false,
        status: 409,
        error: "جاري معالجة طلب بنفس رقم المرجع حالياً. يرجى الانتظار.",
      };
    }

    processingReferences.add(normalizedRef);
  }

  try {
    // Resolve player display name from Supabase `users` table if missing
    let resolvedPlayerName = input.playerName.trim();
    if (!resolvedPlayerName) {
      const { data: userRow } = await supabase
        .from("users")
        .select("name, data")
        .eq("id", input.userId)
        .maybeSingle();
      resolvedPlayerName = String(userRow?.data?.username || userRow?.name || "").trim();
    }

    const orderId = `trf_${crypto.randomUUID()}`;
    const storedNormalizedRef = hasExplicitRef ? normalizedRef : `NOREF_${orderId}`;

    // 1. Check duplicate normalized_reference directly in Supabase only when user provided a reference number
    if (hasExplicitRef) {
      const { data: existingDup, error: dupErr } = await supabase
        .from("manual_transfer_orders")
        .select("id")
        .eq("normalized_reference", normalizedRef)
        .maybeSingle();

      if (dupErr) {
        const diag = describeSupabaseError(
          dupErr,
          "manual_transfer_orders",
          "تعذر التحقق من رقم المرجع في قاعدة البيانات."
        );
        return { ok: false, status: diag.status, error: diag.message };
      }

      if (existingDup) {
        return {
          ok: false,
          status: 409,
          error: "رقم المرجع / العملية هذا مستخدم بالفعل في طلب سابق ولا يمكن تكراره.",
        };
      }
    }

    // 2. Upload mandatory receipt image to Supabase Storage bucket "receipts"
    let uploadedObjectPath: string | null = null;
    let receiptUrl = "";
    if (parsedReceipt) {
      const uploadRes = await uploadReceiptToSupabaseStorage(supabase, {
        userId: input.userId,
        orderId,
        receipt: parsedReceipt,
      });
      if (!uploadRes.ok) {
        return { ok: false, status: uploadRes.status, error: uploadRes.error };
      }
      uploadedObjectPath = uploadRes.objectPath;
      receiptUrl = uploadRes.receiptUrl;
    }

    const nowIso = new Date().toISOString();
    const order: ManualTransferOrder = {
      id: orderId,
      userId: input.userId,
      playerName: stripControlChars(resolvedPlayerName || input.playerEmail.split("@")[0] || "قبطان", 80),
      playerEmail: stripControlChars(input.playerEmail.toLowerCase(), 120),
      packageId: pkg.id,
      packageTitle: pkg.title,
      amountSar: Number(pkg.price),
      currency: "SAR",
      givesGems: Math.max(0, Math.round(Number(pkg.givesGems) || 0)),
      hasCargoShips: Boolean(pkg.givesCargoShips && pkg.givesCargoShips.length > 0),
      referenceNumber: hasExplicitRef ? stripControlChars(trimmedRef, 80) : "",
      normalizedReference: storedNormalizedRef,
      senderName: stripControlChars(input.senderName, 80),
      proofNote: stripControlChars(input.proofNote, 500),
      receiptUrl: sanitizeReceiptUrlForClient(receiptUrl),
      status: "pending",
      createdAt: nowIso,
      reviewedAt: null,
      reviewedBy: null,
      reviewNote: "",
      creditedAt: null,
    };

    // 3. Insert strictly into Supabase `manual_transfer_orders` with status = 'pending' only
    const insertRow = mapNewPendingOrderToSupabaseInsertRow(order);
    const { data: inserted, error: insertErr } = await supabase
      .from("manual_transfer_orders")
      .insert(insertRow)
      .select("*")
      .single();

    if (insertErr) {
      // Clean up uploaded receipt file if DB row insert fails
      if (uploadedObjectPath) {
        await supabase.storage.from(RECEIPTS_BUCKET).remove([uploadedObjectPath]).catch(() => {});
      }

      const errMsgLower = String(insertErr.message || "").toLowerCase();
      if (errMsgLower.includes("receipt_url")) {
        return {
          ok: false,
          status: 503,
          error:
            "عمود receipt_url غير موجود في جدول manual_transfer_orders. يرجى تنفيذ: alter table manual_transfer_orders add column if not exists receipt_url text default ''; في Supabase SQL Editor.",
        };
      }
      if (String(insertErr.code || "") === "23505") {
        return {
          ok: false,
          status: 409,
          error: "رقم المرجع / العملية هذا مستخدم بالفعل في طلب سابق ولا يمكن تكراره.",
        };
      }
      const diag = describeSupabaseError(
        insertErr,
        "manual_transfer_orders",
        "تعذر حفظ طلب التحويل في قاعدة البيانات."
      );
      return { ok: false, status: diag.status, error: diag.message };
    }

    if (!inserted) {
      if (uploadedObjectPath) {
        await supabase.storage.from(RECEIPTS_BUCKET).remove([uploadedObjectPath]).catch(() => {});
      }
      return {
        ok: false,
        status: 500,
        error: "لم يُعد خادم قاعدة البيانات سجل الطلب بعد الإدراج.",
      };
    }

    return { ok: true, order: mapSupabaseRowToOrder(inserted) };
  } finally {
    if (hasExplicitRef) {
      processingReferences.delete(normalizedRef);
    }
  }
}

export async function listTransferOrdersForUser(
  supabase: SupabaseClient,
  userId: string
): Promise<ManualTransferOrder[]> {
  const { data, error } = await supabase
    .from("manual_transfer_orders")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    const diag = describeSupabaseError(
      error,
      "manual_transfer_orders",
      "تعذر جلب طلبات التحويل الخاصة بك من Supabase."
    );
    const err = new Error(diag.message);
    (err as any).statusCode = diag.status;
    throw err;
  }

  const orders = Array.isArray(data) ? data.map(mapSupabaseRowToOrder) : [];
  return attachSignedReceiptUrls(supabase, orders);
}

export async function listTransferOrdersForAdmin(
  supabase: SupabaseClient,
  statusFilter?: string
): Promise<ManualTransferOrder[]> {
  const validFilter =
    statusFilter === "pending" || statusFilter === "approved" || statusFilter === "rejected"
      ? statusFilter
      : null;

  let query = supabase
    .from("manual_transfer_orders")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);

  if (validFilter) {
    query = query.eq("status", validFilter);
  }

  const { data, error } = await query;
  if (error) {
    const diag = describeSupabaseError(
      error,
      "manual_transfer_orders",
      "تعذر جلب قائمة طلبات التحويل من Supabase."
    );
    const err = new Error(diag.message);
    (err as any).statusCode = diag.status;
    throw err;
  }

  const orders = Array.isArray(data) ? data.map(mapSupabaseRowToOrder) : [];
  return attachSignedReceiptUrls(supabase, orders);
}

async function fetchSingleOrderFromSupabase(
  supabase: SupabaseClient,
  orderId: string
): Promise<{ ok: true; order: ManualTransferOrder | null } | { ok: false; status: number; error: string }> {
  const { data, error } = await supabase
    .from("manual_transfer_orders")
    .select("*")
    .eq("id", orderId)
    .maybeSingle();

  if (error) {
    const diag = describeSupabaseError(
      error,
      "manual_transfer_orders",
      "تعذر قراءة بيانات الطلب من Supabase."
    );
    return { ok: false, status: diag.status, error: diag.message };
  }

  return { ok: true, order: data ? mapSupabaseRowToOrder(data) : null };
}

async function creditPackageRewardsToPlayerInSupabase(
  supabase: SupabaseClient,
  userId: string,
  orderId: string,
  pkg: RechargePackageSpec
): Promise<{ ok: true; alreadyCredited: boolean; newGems: number } | { ok: false; error: string }> {
  const { data: userRow, error: readErr } = await supabase
    .from("users")
    .select("*")
    .eq("id", userId)
    .maybeSingle();

  if (readErr) {
    return { ok: false, error: `تعذر قراءة حساب اللاعب من قاعدة البيانات: ${readErr.message}` };
  }
  if (!userRow) {
    return { ok: false, error: "لم يتم العثور على حساب اللاعب في جدول users." };
  }

  const existingData =
    userRow.data && typeof userRow.data === "object"
      ? { ...(userRow.data as Record<string, any>) }
      : {};

  const fulfillmentKey = `manual_transfer:${orderId}`;
  const existingFulfilled: string[] = Array.isArray(existingData.fulfilledPaymentIds)
    ? existingData.fulfilledPaymentIds.filter((x: unknown): x is string => typeof x === "string")
    : [];

  if (existingFulfilled.includes(fulfillmentKey)) {
    const existingGems =
      typeof existingData.gems === "number" ? existingData.gems : Number(userRow.gems || 0);
    return { ok: true, alreadyCredited: true, newGems: existingGems };
  }

  const currentGems =
    typeof existingData.gems === "number"
      ? existingData.gems
      : Math.max(0, Math.round(Number(userRow.gems || 0)));
  const addedGems = Math.max(0, Math.round(Number(pkg.givesGems) || 0));
  const nextGems = currentGems + addedGems;
  existingData.gems = nextGems;

  // Credit bonus weapons (e.g. atomicBomb)
  if (pkg.givesWeapons && typeof pkg.givesWeapons === "object") {
    const nextWeapons =
      existingData.weapons && typeof existingData.weapons === "object"
        ? { ...(existingData.weapons as Record<string, number>) }
        : {};
    for (const [k, rawQty] of Object.entries(pkg.givesWeapons)) {
      const qty = Math.max(0, Math.round(Number(rawQty) || 0));
      if (qty <= 0) continue;
      nextWeapons[k] = (Number(nextWeapons[k]) || 0) + qty;
    }
    existingData.weapons = nextWeapons;
  }

  // Credit exclusive SS dragon weapon(s) — strictly obtained via recharge approval
  const ssCount = Math.max(0, Math.round(Number(pkg.givesDragonSSGear) || 0));
  if (ssCount > 0) {
    const existingDragon: Record<string, any> =
      existingData.dragonState && typeof existingData.dragonState === "object"
        ? { ...(existingData.dragonState as Record<string, any>) }
        : {
            name: "بيضة التنين",
            element: "fire",
            level: 0,
            xp: 0,
            stars: 0,
            starShards: 0,
            eggType: "fire",
            hatched: false,
            eggHatchPoints: 0,
            energy: 0,
            maxEnergy: 0,
            arenaWinsTotal: 0,
            chestProgress: 0,
            freeBattlesLeft: 0,
            lastResetDate: new Date().toISOString().slice(0, 10),
            equipped: {},
            inventory: [],
            presets: [],
          };
    const currentInv = Array.isArray(existingDragon.inventory)
      ? [...existingDragon.inventory]
      : [];
    const dragonLevel = Math.max(1, Number(existingDragon.level) || 15);
    const levelBand = Math.min(60, Math.max(20, Math.ceil(dragonLevel / 10) * 10));
    const lMult = 0.65 + (levelBand / 10) * 0.42;
    const baseFactor = 3.0 * lMult;
    const newSSItems = Array.from({ length: ssCount }, (_, idx) => ({
      id: `dg_ss_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 7)}`,
      name: "نصل ناب التنين (خرافي)",
      slot: "weapon",
      rarity: "SS",
      level: levelBand,
      enhance: 0,
      atkBonus: Math.round(6200 * baseFactor),
      defBonus: 0,
      hpBonus: 0,
      critRateBonus: Math.min(25, Math.round(4 + 6 + 3.0 * 2.5)),
      critDmgBonus: Math.round(14000 * baseFactor),
      exclusiveSource: "recharge",
    }));
    existingDragon.inventory = [...newSSItems, ...currentInv];
    existingData.dragonState = existingDragon;
  }

  // Credit bonus crew (for Cargo Ships bundle)
  if (pkg.givesCrew && typeof pkg.givesCrew === "object") {
    const nextCrewInventory =
      existingData.crewInventory && typeof existingData.crewInventory === "object"
        ? { ...(existingData.crewInventory as Record<string, number>) }
        : {};
    const nextCrewServices =
      existingData.crewServices && typeof existingData.crewServices === "object"
        ? { ...(existingData.crewServices as Record<string, any>) }
        : {};

    for (const [k, rawQty] of Object.entries(pkg.givesCrew)) {
      const qty = Math.max(0, Math.round(Number(rawQty) || 0));
      if (qty <= 0) continue;
      nextCrewInventory[k] = (Number(nextCrewInventory[k]) || 0) + qty;
      if (k === "sailor") {
        nextCrewInventory.sailors = nextCrewInventory.sailor;
      }
      if (k === "fixer_epic") {
        nextCrewServices.repairer_legendary =
          (Number(nextCrewServices.repairer_legendary) || 0) + qty;
      }
    }

    existingData.crewInventory = nextCrewInventory;
    existingData.crewServices = nextCrewServices;
  }

  // Credit Cargo Ships bundle (3 cargo ships)
  if (Array.isArray(pkg.givesCargoShips) && pkg.givesCargoShips.length > 0) {
    const defaultSlots = [
      { id: "s1", left: "27%", top: "41%" },
      { id: "s2", left: "26%", top: "53%" },
      { id: "s3", left: "29%", top: "65%" },
    ];
    const baseShips = Array.isArray(existingData.ships) ? [...existingData.ships] : [];
    pkg.givesCargoShips.forEach((cargoSpec, idx) => {
      const slotIdx = typeof cargoSpec.slotIndex === "number" ? cargoSpec.slotIndex : idx;
      const slotDefaults = defaultSlots[slotIdx] || {
        id: `s${slotIdx + 1}`,
        left: "27%",
        top: "55%",
      };
      const existingShip = baseShips[slotIdx] || {};
      const cargoCap = Number(cargoSpec.cargo) || 30000;
      baseShips[slotIdx] = {
        ...existingShip,
        id: existingShip.id || slotDefaults.id,
        name: cargoSpec.name || `سفينة الشحن ${slotIdx + 1}`,
        status: "docked",
        left: existingShip.left || slotDefaults.left,
        top: existingShip.top || slotDefaults.top,
        scaleX: existingShip.scaleX ?? 1,
        moving: false,
        exists: true,
        crewPower: existingShip.crewPower || 0,
        hasNetUpgrade: Boolean(existingShip.hasNetUpgrade),
        hasEngineUpgrade: Boolean(existingShip.hasEngineUpgrade),
        level: Math.min(30, Math.max(Number(existingShip.level) || 1, 1)),
        hook: Math.max(Number(existingShip.hook) || 50, 500),
        cargo: cargoCap,
        heart: cargoCap,
        maxHeart: cargoCap,
        energySyncedToCargo: true,
        durationStr: cargoSpec.durationStr || "1س",
        power: Number(cargoSpec.power) || 1200,
        armor: Number(cargoSpec.armor) || 1200,
        fishTypes:
          Array.isArray(cargoSpec.fishTypes) && cargoSpec.fishTypes.length > 0
            ? cargoSpec.fishTypes
            : [CARGO_SHIP_FISH.name],
        expectedFish:
          Array.isArray(cargoSpec.fishTypes) && cargoSpec.fishTypes.length > 0
            ? cargoSpec.fishTypes[0]
            : CARGO_SHIP_FISH.name,
        fishingStartTime: undefined,
        fishingEndTime: undefined,
        fishingDurationMs: undefined,
        imgEmoji: "🚢",
        isCargoShip: true,
        customImage: cargoSpec.image,
      };
    });
    existingData.ships = baseShips;
  }

  const nowIso = new Date().toISOString();
  existingData.fulfilledPaymentIds = [...existingFulfilled, fulfillmentKey].slice(-200);
  existingData.updatedAt = nowIso;

  const { error: writeErr } = await supabase
    .from("users")
    .update({
      gems: nextGems,
      data: existingData,
      updated_at: nowIso,
    })
    .eq("id", userId);

  if (writeErr) {
    return {
      ok: false,
      error: `تعذر تحديث رصيد وعناصر اللاعب في قاعدة البيانات: ${writeErr.message}`,
    };
  }

  return { ok: true, alreadyCredited: false, newGems: nextGems };
}

export async function approveTransferOrder(
  supabase: SupabaseClient,
  params: {
    orderId: string;
    reviewedBy: string;
    reviewNote?: string;
  }
): Promise<
  | { ok: true; order: ManualTransferOrder; newGems: number }
  | { ok: false; status: number; error: string }
> {
  const orderId = params.orderId.trim();
  if (!isValidOrderId(orderId)) {
    return { ok: false, status: 400, error: "معرف الطلب غير صالح." };
  }
  if (processingOrderIds.has(orderId)) {
    return { ok: false, status: 409, error: "جاري معالجة هذا الطلب حالياً." };
  }

  processingOrderIds.add(orderId);
  try {
    const fetchRes = await fetchSingleOrderFromSupabase(supabase, orderId);
    if (!fetchRes.ok) {
      return fetchRes;
    }
    if (!fetchRes.order) {
      return { ok: false, status: 404, error: "لم يتم العثور على طلب التحويل المطلوب." };
    }

    const order = fetchRes.order;
    if (order.status !== "pending" || order.creditedAt) {
      return {
        ok: false,
        status: 409,
        error:
          order.status === "approved"
            ? "تم اعتماد هذا الطلب وصرف عناصره مسبقاً ولا يمكن اعتماده مرتين."
            : "تم رفض هذا الطلب مسبقاً ولا يمكن اعتماده.",
      };
    }

    // Recompute exact package rewards strictly from server catalog
    const pkg = getRechargePackageById(order.packageId);
    if (!pkg) {
      return { ok: false, status: 400, error: "الباقة المرتبطة بالطلب غير صالحة في الكتالوج." };
    }

    const nowIso = new Date().toISOString();
    const cleanReviewNote = String(params.reviewNote || "").trim().slice(0, 300);

    // Atomically lock status transition in Supabase
    const { data: claimedRows, error: claimErr } = await supabase
      .from("manual_transfer_orders")
      .update({
        status: "approved",
        reviewed_at: nowIso,
        reviewed_by: params.reviewedBy,
        review_note: cleanReviewNote,
        credited_at: nowIso,
      })
      .eq("id", orderId)
      .eq("status", "pending")
      .is("credited_at", null)
      .select("*");

    if (claimErr) {
      const diag = describeSupabaseError(
        claimErr,
        "manual_transfer_orders",
        "تعذر قفل حالة الطلب للاعتماد في Supabase."
      );
      return { ok: false, status: diag.status, error: diag.message };
    }
    if (!claimedRows || claimedRows.length === 0) {
      return {
        ok: false,
        status: 409,
        error: "تمت معالجة هذا الطلب مسبقاً من قِبل مشرف آخر ولا يمكن اعتماده مرتين.",
      };
    }

    const creditRes = await creditPackageRewardsToPlayerInSupabase(
      supabase,
      order.userId,
      order.id,
      pkg
    );
    if (!creditRes.ok) {
      // Roll back status to pending if crediting failed before saving
      await supabase
        .from("manual_transfer_orders")
        .update({
          status: "pending",
          reviewed_at: null,
          reviewed_by: null,
          credited_at: null,
        })
        .eq("id", orderId)
        .eq("status", "approved");
      return { ok: false, status: 500, error: creditRes.error };
    }

    return {
      ok: true,
      order: mapSupabaseRowToOrder(claimedRows[0]),
      newGems: creditRes.newGems,
    };
  } finally {
    processingOrderIds.delete(orderId);
  }
}

export async function rejectTransferOrder(
  supabase: SupabaseClient,
  params: {
    orderId: string;
    reviewedBy: string;
    reviewNote?: string;
  }
): Promise<{ ok: true; order: ManualTransferOrder } | { ok: false; status: number; error: string }> {
  const orderId = params.orderId.trim();
  if (!isValidOrderId(orderId)) {
    return { ok: false, status: 400, error: "معرف الطلب غير صالح." };
  }
  if (processingOrderIds.has(orderId)) {
    return { ok: false, status: 409, error: "جاري معالجة هذا الطلب حالياً." };
  }

  processingOrderIds.add(orderId);
  try {
    const fetchRes = await fetchSingleOrderFromSupabase(supabase, orderId);
    if (!fetchRes.ok) {
      return fetchRes;
    }
    if (!fetchRes.order) {
      return { ok: false, status: 404, error: "لم يتم العثور على طلب التحويل المطلوب." };
    }

    const order = fetchRes.order;
    if (order.status !== "pending") {
      return {
        ok: false,
        status: 409,
        error:
          order.status === "approved"
            ? "تم اعتماد هذا الطلب مسبقاً ولا يمكن رفضه."
            : "تم رفض هذا الطلب مسبقاً.",
      };
    }

    const nowIso = new Date().toISOString();
    const cleanReviewNote =
      String(params.reviewNote || "").trim().slice(0, 300) || "تعذر مطابقة بيانات التحويل.";

    const { data: updatedRows, error: updateErr } = await supabase
      .from("manual_transfer_orders")
      .update({
        status: "rejected",
        reviewed_at: nowIso,
        reviewed_by: params.reviewedBy,
        review_note: cleanReviewNote,
      })
      .eq("id", orderId)
      .eq("status", "pending")
      .select("*");

    if (updateErr) {
      const diag = describeSupabaseError(
        updateErr,
        "manual_transfer_orders",
        "تعذر تحديث حالة الطلب إلى مرفوض في Supabase."
      );
      return { ok: false, status: diag.status, error: diag.message };
    }
    if (!updatedRows || updatedRows.length === 0) {
      return { ok: false, status: 409, error: "تمت معالجة هذا الطلب مسبقاً." };
    }
    return { ok: true, order: mapSupabaseRowToOrder(updatedRows[0]) };
  } finally {
    processingOrderIds.delete(orderId);
  }
}
