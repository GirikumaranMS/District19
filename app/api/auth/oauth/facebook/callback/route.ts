import { NextResponse } from "next/server";
import {
  computeFacebookAppSecretProof,
  getAppBaseUrl,
  getCookieValue,
  issueCustomerOAuthSession,
  OAUTH_PENDING_EMAIL_COOKIE,
  OAUTH_STATE_COOKIE,
  OAuthStatePayload,
  PendingOAuthProfile,
  redirectWithOAuthError,
  resolveOrCreateOAuthUser,
  sanitizeReturnUrl,
  signOAuthCookieToken,
  verifyOAuthCookieToken,
} from "@/lib/auth/oauth";
import { getClientIp } from "@/lib/auth/rate-limiter";

export async function GET(req: Request) {
  const baseUrl = getAppBaseUrl(req);
  const url = new URL(req.url);
  const oauthError = url.searchParams.get("error");
  const code = url.searchParams.get("code");
  const returnedState = url.searchParams.get("state");

  const stateCookie = getCookieValue(req, OAUTH_STATE_COOKIE);
  const stored = verifyOAuthCookieToken<OAuthStatePayload>(stateCookie);
  const returnUrl = sanitizeReturnUrl(stored?.returnUrl, "/account");

  if (oauthError) {
    return redirectWithOAuthError(baseUrl, oauthError, returnUrl);
  }

  if (!code || !returnedState || !stored || stored.provider !== "facebook" || stored.state !== returnedState) {
    return redirectWithOAuthError(baseUrl, "invalid_oauth_state", returnUrl);
  }

  const appId = process.env.FACEBOOK_APP_ID;
  const appSecret = process.env.FACEBOOK_APP_SECRET;
  if (!appId || !appSecret) {
    return redirectWithOAuthError(baseUrl, "provider_not_configured", returnUrl);
  }

  try {
    const tokenEndpoint = new URL("https://graph.facebook.com/v19.0/oauth/access_token");
    tokenEndpoint.searchParams.set("client_id", appId);
    tokenEndpoint.searchParams.set("client_secret", appSecret);
    tokenEndpoint.searchParams.set("redirect_uri", `${baseUrl}/api/auth/oauth/facebook/callback`);
    tokenEndpoint.searchParams.set("code", code);
    if (stored.codeVerifier) {
      tokenEndpoint.searchParams.set("code_verifier", stored.codeVerifier);
    }

    const tokenRes = await fetch(tokenEndpoint.toString());
    if (!tokenRes.ok) {
      return redirectWithOAuthError(baseUrl, "network_error", returnUrl);
    }

    const tokenData = await tokenRes.json();
    const accessToken = tokenData?.access_token;
    if (!accessToken) {
      return redirectWithOAuthError(baseUrl, "network_error", returnUrl);
    }

    const meUrl = new URL("https://graph.facebook.com/v19.0/me");
    meUrl.searchParams.set("fields", "id,name,email,picture.type(large)");
    meUrl.searchParams.set("access_token", accessToken);
    meUrl.searchParams.set("appsecret_proof", computeFacebookAppSecretProof(accessToken, appSecret));

    const profileRes = await fetch(meUrl.toString());
    if (!profileRes.ok) {
      return redirectWithOAuthError(baseUrl, "network_error", returnUrl);
    }

    const profile = await profileRes.json();
    if (!profile?.id) {
      return redirectWithOAuthError(baseUrl, "invalid_profile", returnUrl);
    }

    const avatarUrl = profile?.picture?.data?.url || null;
    const result = await resolveOrCreateOAuthUser(
      {
        provider: "facebook",
        providerAccountId: String(profile.id),
        email: profile.email || null,
        // Meta returns verified email when present on user object
        emailVerified: Boolean(profile.email),
        name: profile.name || "District19 Member",
        avatar: avatarUrl,
      },
      getClientIp(req),
      req.headers.get("user-agent") || undefined
    );

    if (result.status === "error" && result.code === "email_required") {
      // Prompt customer to provide and confirm an email address before completing signup
      const pendingToken = signOAuthCookieToken<PendingOAuthProfile>({
        provider: "facebook",
        providerAccountId: String(profile.id),
        name: profile.name || "District19 Member",
        avatar: avatarUrl,
        returnUrl,
      });

      const emailPromptUrl = new URL(`${baseUrl}/login`);
      emailPromptUrl.searchParams.set("oauth", "email_required");
      emailPromptUrl.searchParams.set("provider", "facebook");
      emailPromptUrl.searchParams.set("redirect", returnUrl);

      const response = NextResponse.redirect(emailPromptUrl.toString());
      response.cookies.delete(OAUTH_STATE_COOKIE);
      response.cookies.set(OAUTH_PENDING_EMAIL_COOKIE, pendingToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 600,
      });
      return response;
    }

    if (result.status !== "ok") {
      return redirectWithOAuthError(baseUrl, result.code, returnUrl);
    }

    const successUrl = new URL(`${baseUrl}${returnUrl}`);
    successUrl.searchParams.set("oauth", "success");
    const response = NextResponse.redirect(successUrl.toString());
    return await issueCustomerOAuthSession(response, result, req, "facebook");
  } catch (error) {
    console.error("Facebook OAuth callback error:", error);
    return redirectWithOAuthError(baseUrl, "network_error", returnUrl);
  }
}
