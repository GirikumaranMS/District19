import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { sanitizeReturnUrl } from "@/lib/auth/safe-redirect";
import { getAppBaseUrl } from "@/lib/auth/oauth";
import {
  getSupabaseServerConfig,
  isStaffRole,
  syncSupabaseUserRecord,
} from "@/lib/auth/supabase";
import { attachSessionCookie, createAuthenticatedSession } from "@/lib/auth/session-server";
import { createAuditLog } from "@/lib/audit/logger";
import { getClientIp } from "@/lib/auth/rate-limiter";

export const dynamic = "force-dynamic";

function parseRequestCookies(req: Request) {
  const cookieHeader = req.headers.get("cookie") || "";
  return cookieHeader
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const idx = part.indexOf("=");
      if (idx === -1) return { name: part, value: "" };
      try {
        return {
          name: decodeURIComponent(part.slice(0, idx).trim()),
          value: decodeURIComponent(part.slice(idx + 1).trim()),
        };
      } catch {
        return {
          name: part.slice(0, idx).trim(),
          value: part.slice(idx + 1).trim(),
        };
      }
    });
}

/**
 * Handles Supabase Auth PKCE OAuth callback (including Google Sign-In) cleanly:
 * 1. Exchanges `code` for Supabase session cookies and applies them onto the redirect response.
 * 2. Syncs/links Prisma User via `supabaseUserId` / verified email.
 * 3. Attaches `d19_token` session cookie so storefront, cart, checkout & orders align seamlessly.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const errorParam = url.searchParams.get("error");
  const nextPath = sanitizeReturnUrl(
    url.searchParams.get("next") || url.searchParams.get("redirect"),
    "/account"
  );
  const baseUrl = getAppBaseUrl(req);

  try {
    if (errorParam) {
      return NextResponse.redirect(
        `${baseUrl}/login?oauth_error=${encodeURIComponent(errorParam)}&redirect=${encodeURIComponent(nextPath)}`
      );
    }

    const { url: sbUrl, anonKey } = getSupabaseServerConfig();
    if (!sbUrl || !anonKey || !code) {
      return NextResponse.redirect(
        `${baseUrl}/login?oauth_error=provider_not_configured&redirect=${encodeURIComponent(nextPath)}`
      );
    }

    const requestCookies = parseRequestCookies(req);
    const cookiesToSet: Array<{ name: string; value: string; options?: Record<string, any> }> = [];
    const supabase = createServerClient(sbUrl, anonKey, {
      cookies: {
        getAll() {
          return requestCookies;
        },
        setAll(list) {
          cookiesToSet.push(...list);
        },
      },
    });

    const { error: exchangeErr } = await supabase.auth.exchangeCodeForSession(code);
    if (exchangeErr) {
      console.error("Supabase OAuth code exchange failed:", exchangeErr.message);
      return NextResponse.redirect(
        `${baseUrl}/login?oauth_error=invalid_oauth_state&redirect=${encodeURIComponent(nextPath)}`
      );
    }

    const {
      data: { user: sbUser },
      error: userErr,
    } = await supabase.auth.getUser();

    if (userErr || !sbUser) {
      console.error("Supabase OAuth user lookup failed:", userErr?.message);
      return NextResponse.redirect(
        `${baseUrl}/login?oauth_error=invalid_profile&redirect=${encodeURIComponent(nextPath)}`
      );
    }

    const prismaUser = await syncSupabaseUserRecord(sbUser);
    if (!prismaUser) {
      return NextResponse.redirect(
        `${baseUrl}/login?oauth_error=invalid_profile&redirect=${encodeURIComponent(nextPath)}`
      );
    }

    if (!prismaUser.isActive) {
      await supabase.auth.signOut().catch(() => {});
      return NextResponse.redirect(`${baseUrl}/login?oauth_error=account_disabled`);
    }

    const sessionMaxAgeSeconds = isStaffRole(prismaUser.role) ? 8 * 60 * 60 : 7 * 24 * 60 * 60;
    const { token, maxAgeSeconds } = await createAuthenticatedSession({
      user: {
        id: prismaUser.id,
        email: prismaUser.email,
        name: prismaUser.name,
        role: prismaUser.role,
        tokenVersion: prismaUser.tokenVersion,
      },
      req,
      loginMethod: prismaUser.lastLoginMethod || "google",
      maxAgeSeconds: sessionMaxAgeSeconds,
    });

    await createAuditLog({
      actorId: prismaUser.id,
      actorEmail: prismaUser.email,
      actorRole: prismaUser.role,
      action: "LOGIN",
      entity: "Auth",
      entityId: prismaUser.id,
      ipAddress: getClientIp(req),
      userAgent: req.headers.get("user-agent") || undefined,
      afterState: { method: prismaUser.lastLoginMethod || "google", provider: "supabase" },
    }).catch((err) => console.warn("[auth/callback] audit log skipped:", err));

    const targetRedirect =
      isStaffRole(prismaUser.role) && nextPath === "/account" ? "/admin/dashboard" : nextPath;

    const res = NextResponse.redirect(`${baseUrl}${targetRedirect}`);
    for (const { name, value, options } of cookiesToSet) {
      res.cookies.set(name, value, options);
    }
    attachSessionCookie(res, token, maxAgeSeconds);
    return res;
  } catch (err) {
    console.error("[auth/callback] Unexpected error:", err);
    return NextResponse.redirect(
      `${baseUrl}/login?oauth_error=callback_failed&redirect=${encodeURIComponent(nextPath)}`
    );
  }
}
