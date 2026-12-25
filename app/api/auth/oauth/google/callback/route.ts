import { NextResponse } from "next/server";
import {
  getAppBaseUrl,
  getCookieValue,
  issueCustomerOAuthSession,
  OAUTH_STATE_COOKIE,
  OAuthStatePayload,
  redirectWithOAuthError,
  resolveOrCreateOAuthUser,
  sanitizeReturnUrl,
  verifyGoogleIdTokenClaims,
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

  if (!code || !returnedState || !stored || stored.provider !== "google" || stored.state !== returnedState) {
    return redirectWithOAuthError(baseUrl, "invalid_oauth_state", returnUrl);
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return redirectWithOAuthError(baseUrl, "provider_not_configured", returnUrl);
  }

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: `${baseUrl}/api/auth/oauth/google/callback`,
        grant_type: "authorization_code",
        ...(stored.codeVerifier ? { code_verifier: stored.codeVerifier } : {}),
      }),
    });

    if (!tokenRes.ok) {
      return redirectWithOAuthError(baseUrl, "network_error", returnUrl);
    }

    const tokenData = await tokenRes.json();
    const accessToken = tokenData?.access_token;
    if (!accessToken) {
      return redirectWithOAuthError(baseUrl, "network_error", returnUrl);
    }

    if (!verifyGoogleIdTokenClaims(tokenData?.id_token, stored.nonce, clientId)) {
      return redirectWithOAuthError(baseUrl, "invalid_oauth_state", returnUrl);
    }

    const profileRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!profileRes.ok) {
      return redirectWithOAuthError(baseUrl, "network_error", returnUrl);
    }

    const profile = await profileRes.json();
    if (!profile?.sub) {
      return redirectWithOAuthError(baseUrl, "invalid_profile", returnUrl);
    }

    const result = await resolveOrCreateOAuthUser(
      {
        provider: "google",
        providerAccountId: String(profile.sub),
        email: profile.email || null,
        emailVerified: Boolean(profile.email_verified),
        name: profile.name || profile.given_name || "District19 Member",
        avatar: profile.picture || null,
      },
      getClientIp(req),
      req.headers.get("user-agent") || undefined
    );

    if (result.status !== "ok") {
      return redirectWithOAuthError(baseUrl, result.code, returnUrl);
    }

    const successUrl = new URL(`${baseUrl}${returnUrl}`);
    successUrl.searchParams.set("oauth", "success");
    const response = NextResponse.redirect(successUrl.toString());
    return await issueCustomerOAuthSession(response, result, req, "google");
  } catch (error) {
    console.error("Google OAuth callback error:", error);
    return redirectWithOAuthError(baseUrl, "network_error", returnUrl);
  }
}
