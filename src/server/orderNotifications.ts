import type { ManualTransferOrder } from "./transferOrdersStore";

function parseChatIds(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(/[,\s;]+/)
    .map((id) => id.trim())
    .filter(Boolean);
}

function formatOrderAlertText(order: ManualTransferOrder): string {
  const rewardSummary = order.hasCargoShips
    ? `${order.givesGems.toLocaleString("en-US")} جوهرة + باقة سفن الشحن`
    : `${order.givesGems.toLocaleString("en-US")} جوهرة`;

  const lines = [
    "🔔 طلب تحويل بنكي جديد — فرسان المرجان",
    "",
    `• رقم الطلب: ${order.id}`,
    `• اللاعب: ${order.playerName || "غير محدد"}${order.playerEmail ? ` (${order.playerEmail})` : ""}`,
    `• الباقة: ${order.packageTitle}`,
    `• المبلغ: ${order.amountSar} ${order.currency}`,
    `• المحتوى: ${rewardSummary}`,
    `• رقم المرجع: ${order.referenceNumber || "غير مرفق (حسب الإيصال)"}`,
    `• اسم المحوّل: ${order.senderName || "غير مرفق"}`,
  ];

  if (order.proofNote) {
    lines.push(`• ملاحظة التحويل: ${order.proofNote}`);
  }
  lines.push(`• صورة الإيصال: ${order.receiptUrl ? "مرفقة ✅" : "غير مرفقة"}`);

  lines.push(`• الحالة: قيد المراجعة (${order.status})`);
  lines.push(`• الوقت: ${order.createdAt}`);

  return lines.join("\n");
}

async function sendTelegramOrderAlert(order: ManualTransferOrder): Promise<void> {
  const botToken = String(process.env.TELEGRAM_BOT_TOKEN || "").trim();
  const chatIds = parseChatIds(process.env.TELEGRAM_CHAT_ID);

  if (!botToken || chatIds.length === 0) {
    return;
  }

  const text = formatOrderAlertText(order);
  const endpoint = `https://api.telegram.org/bot${botToken}/sendMessage`;

  await Promise.allSettled(
    chatIds.map(async (chatId) => {
      try {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            chat_id: chatId,
            text,
            disable_web_page_preview: true,
          }),
          signal: AbortSignal.timeout(3500),
        });

        if (!response.ok) {
          const errText = await response.text().catch(() => "");
          console.error(
            `[OrderNotifications] Telegram alert failed (${response.status}) for chat ${chatId}:`,
            errText.slice(0, 300)
          );
        }
      } catch (err) {
        console.error(`[OrderNotifications] Telegram alert error for chat ${chatId}:`, err);
      }
    })
  );
}

function isDisallowedWebhookHost(hostname: string): boolean {
  const h = String(hostname || "").trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (!h) return true;
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local")) return true;
  if (h === "0.0.0.0" || h === "::1" || h === "::") return true;
  if (/^127\./.test(h)) return true;
  if (/^10\./.test(h)) return true;
  if (/^192\.168\./.test(h)) return true;
  if (/^169\.254\./.test(h)) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(h)) return true;
  if (/^(fc|fd)[0-9a-f:]+$/i.test(h)) return true;
  if (/^fe80:/i.test(h)) return true;
  if (h === "metadata.google.internal") return true;
  return false;
}

async function sendWebhookOrderAlert(order: ManualTransferOrder): Promise<void> {
  const webhookUrl = String(process.env.ORDER_ALERT_WEBHOOK_URL || "").trim();
  if (!webhookUrl) {
    return;
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(webhookUrl);
  } catch {
    console.warn("[OrderNotifications] ORDER_ALERT_WEBHOOK_URL is not a valid URL.");
    return;
  }

  if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
    console.warn("[OrderNotifications] ORDER_ALERT_WEBHOOK_URL must use http or https.");
    return;
  }

  if (isDisallowedWebhookHost(parsedUrl.hostname)) {
    console.warn("[OrderNotifications] Blocked disallowed internal/metadata webhook host.");
    return;
  }

  try {
    const response = await fetch(parsedUrl.toString(), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        event: "transfer_order.created",
        timestamp: new Date().toISOString(),
        text: formatOrderAlertText(order),
        order,
      }),
      redirect: "error",
      signal: AbortSignal.timeout(3500),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      console.error(
        `[OrderNotifications] Webhook alert failed (${response.status}):`,
        errText.slice(0, 300)
      );
    }
  } catch (err) {
    console.error("[OrderNotifications] Webhook alert error:", err);
  }
}

export async function notifyNewTransferOrder(order: ManualTransferOrder): Promise<void> {
  try {
    await Promise.allSettled([
      sendTelegramOrderAlert(order),
      sendWebhookOrderAlert(order),
    ]);
  } catch (err) {
    console.error("[OrderNotifications] Unexpected notification error:", err);
  }
}
