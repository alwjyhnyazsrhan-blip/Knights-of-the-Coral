import { Request, Response, NextFunction } from "express";
import { getServerSupabaseClient } from "../server/supabaseAdmin";
import { verifyPlayerSessionToken } from "../server/sessionTokens";

export interface AuthenticatedUser {
  uid: string;
  email: string;
  name: string;
  authMethod: "server_session" | "supabase_auth";
}

export interface AuthRequest extends Request {
  user?: AuthenticatedUser;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = String(req.headers.authorization || "").trim();
  if (!authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      success: false,
      error: "غير مصرح: مفقود رمز جلسة اللاعب. يرجى تسجيل الدخول أولاً.",
    });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({
      success: false,
      error: "غير مصرح: رمز الجلسة فارغ.",
    });
  }

  const sb = getServerSupabaseClient();
  if (!sb.ok) {
    return res.status(503).json({
      success: false,
      code: "SUPABASE_NOT_CONFIGURED",
      error: sb.error,
      missingEnv: sb.env.missingVars,
    });
  }

  const verifyUserRowExists = async (
    uid: string
  ): Promise<{ ok: true } | { ok: false; status: number; body: Record<string, any> }> => {
    try {
      const { data: userRow, error: userErr } = await sb.client
        .from("users")
        .select("id, data")
        .eq("id", uid)
        .maybeSingle();

      if (userErr) {
        console.error("[requireAuth] Supabase user existence check error:", userErr);
        return {
          ok: false,
          status: 500,
          body: {
            success: false,
            error: "تعذر التحقق من حالة الحساب في قاعدة البيانات.",
          },
        };
      }

      if (!userRow) {
        return {
          ok: false,
          status: 401,
          body: {
            success: false,
            code: "USER_DELETED",
            accountDeleted: true,
            error: "تم حذف هذا الحساب من قاعدة البيانات. يرجى تسجيل الدخول مجدداً.",
          },
        };
      }

      const rowData =
        userRow.data && typeof userRow.data === "object" ? userRow.data : {};
      if (rowData.sessionStatus === "EXPIRED") {
        return {
          ok: false,
          status: 401,
          body: {
            success: false,
            code: "SESSION_EXPIRED",
            error: "انتهت صلاحية الجلسة أو تم تسجيل الدخول من جهاز آخر.",
          },
        };
      }

      return { ok: true };
    } catch (err) {
      console.error("[requireAuth] Unexpected user lookup error:", err);
      return {
        ok: false,
        status: 500,
        body: {
          success: false,
          error: "تعذر التحقق من حالة الحساب في قاعدة البيانات.",
        },
      };
    }
  };

  // 1. Server-signed player session token (issued directly after Supabase users verification)
  if (token.startsWith("usr.")) {
    const verified = verifyPlayerSessionToken(token);
    if (!verified) {
      return res.status(401).json({
        success: false,
        error: "انتهت صلاحية جلسة اللاعب أو تعذر التحقق منها. حدّث الصفحة وأعد المحاولة.",
      });
    }
    const rowCheck = await verifyUserRowExists(verified.uid);
    if (!rowCheck.ok) {
      return res.status(rowCheck.status).json(rowCheck.body);
    }
    req.user = {
      uid: verified.uid,
      email: verified.email,
      name: verified.name,
      authMethod: "server_session",
    };
    return next();
  }

  // 2. Native Supabase Auth JWT verification (no Firebase dependency)
  try {
    const { data, error } = await sb.client.auth.getUser(token);
    if (error || !data?.user?.id) {
      return res.status(401).json({
        success: false,
        error: "انتهت صلاحية الجلسة أو رمز التحقق غير صالح. أعد تسجيل الدخول ثم حاول مجدداً.",
      });
    }
    const supaUser = data.user;
    const rowCheck = await verifyUserRowExists(supaUser.id);
    if (!rowCheck.ok) {
      return res.status(rowCheck.status).json(rowCheck.body);
    }
    req.user = {
      uid: supaUser.id,
      email: String(supaUser.email || "").trim().toLowerCase(),
      name: String(
        supaUser.user_metadata?.full_name ||
          supaUser.user_metadata?.name ||
          supaUser.user_metadata?.username ||
          ""
      ).trim(),
      authMethod: "supabase_auth",
    };
    return next();
  } catch (err: any) {
    console.error("[requireAuth] Supabase token verification error:", err);
    return res.status(401).json({
      success: false,
      error: "تعذر التحقق من جلسة المستخدم عبر Supabase. حدّث الصفحة وحاول مجدداً.",
    });
  }
};
