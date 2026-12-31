import { NextResponse } from "next/server";
import {
  generateOAuthState,
  generatePkcePair,
  getAppBaseUrl,
  OAUTH_STATE_COOKIE,
  OAuthStatePayload,
  redirectWithOAuthError,
  sanitizeReturnUrl,
  signOAuthCookieToken,
  startSupabaseServerOAuth,
} from "@/lib/auth/oauth";

export async function GET(req: Request) {
  const baseUrl = getAppBaseUrl(req);
  const url = new URL(req.url);
  const returnUrl = sanitizeReturnUrl(url.searchParams.get("redirect"), "/account");

  const supabaseRedirect = await startSupabaseServerOAuth(req, "facebook", baseUrl, returnUrl);
  if (supabaseRedirect) {
    return supabaseRedirect;
  }

  const appId = process.env.FACEBOOK_APP_ID;
  if (!appId) {
    return redirectWithOAuthError(baseUrl, "provider_not_configured", returnUrl);
  }

  const state = generateOAuthState();
  const { codeVerifier, codeChallenge } = generatePkcePair();

  const authUrl = new URL("https://www.facebook.com/v19.0/dialog/oauth");
  authUrl.searchParams.set("client_id", appId);
  authUrl.searchParams.set("redirect_uri", `${baseUrl}/api/auth/oauth/facebook/callback`);
  authUrl.searchParams.set("scope", "public_profile,email");
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("code_challenge", codeChallenge);
  authUrl.searchParams.set("code_challenge_method", "S256");

  const stateToken = signOAuthCookieToken<OAuthStatePayload>({
    state,
    codeVerifier,
    provider: "facebook",
    returnUrl,
  });

  const res = NextResponse.redirect(authUrl.toString());
  res.cookies.set(OAUTH_STATE_COOKIE, stateToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });
  return res;
}
