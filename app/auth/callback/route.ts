import { NextResponse } from "next/server";
import { sanitizeReturnUrl } from "@/lib/auth/safe-redirect";
import { getAppBaseUrl } from "@/lib/auth/oauth";
import { createSupabaseServerClient, isStaffRole, syncSupabaseUserToPrisma } from "@/lib/auth/supabase";
import { attachSessionCookie, createAuthenticatedSession } from "@/lib/auth/session-server";
import { createAuditLog } from "@/lib/audit/logger";
import { getClientIp } from "@/lib/auth/rate-limiter";

export const dynamic = "force-dynamic";

/**
 * Handles Supabase Auth PKCE OAuth callback (including Google Sign-In) cleanly:
 * 1. Exchanges `code` for Supabase session cookies.
 * 2. Syncs/links Prisma User via `supabaseUserId` / verified email.
 * 3. Attaches `d19_token` session cookie so storefront, cart, checkout & orders align seamlessly.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const errorParam = url.searchParams.get("error");
  const nextPath = sanitizeReturnUrl(url.searchParams.get("next") || url.searchParams.get("redirect"), "/account");
  const baseUrl = getAppBaseUrl(req);

  if (errorParam) {
    return NextResponse.redirect(
      `${baseUrl}/login?oauth_error=${encodeURIComponent(errorParam)}&redirect=${encodeURIComponent(nextPath)}`
    );
  }

  const supabase = createSupabaseServerClient();
  if (!supabase || !code) {
    return NextResponse.redirect(
      `${baseUrl}/login?oauth_error=provider_not_configured&redirect=${encodeURIComponent(nextPath)}`
    );
  }

  const { error: exchangeErr } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeErr) {
    console.error("Supabase OAuth code exchange failed:", exchangeErr.message);
    return NextResponse.redirect(
      `${baseUrl}/login?oauth_error=invalid_oauth_state&redirect=${encodeURIComponent(nextPath)}`
    );
  }

  const prismaUser = await syncSupabaseUserToPrisma();
  if (!prismaUser) {
    return NextResponse.redirect(
      `${baseUrl}/login?oauth_error=invalid_profile&redirect=${encodeURIComponent(nextPath)}`
    );
  }

  if (!prismaUser.isActive) {
    await supabase.auth.signOut().catch(() => {});
    return NextResponse.redirect(`${baseUrl}/login?oauth_error=account_disabled`);
  }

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
  });

  const targetRedirect =
    isStaffRole(prismaUser.role) && nextPath === "/account"
      ? "/admin"
      : nextPath;

  const res = NextResponse.redirect(`${baseUrl}${targetRedirect}`);
  attachSessionCookie(res, token, maxAgeSeconds);
  return res;
}
