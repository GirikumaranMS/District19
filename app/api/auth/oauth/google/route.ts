import { NextResponse } from "next/server";
import {
  generateOAuthNonce,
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

  const supabaseRedirect = await startSupabaseServerOAuth(req, "google", baseUrl, returnUrl);
  if (supabaseRedirect) {
    return supabaseRedirect;
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    return redirectWithOAuthError(baseUrl, "provider_not_configured", returnUrl);
  }

  const state = generateOAuthState();
  const nonce = generateOAuthNonce();
  const { codeVerifier, codeChallenge } = generatePkcePair();

  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", `${baseUrl}/api/auth/oauth/google/callback`);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", "openid email profile");
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("nonce", nonce);
  authUrl.searchParams.set("code_challenge", codeChallenge);
  authUrl.searchParams.set("code_challenge_method", "S256");
  authUrl.searchParams.set("prompt", "select_account");

  const stateToken = signOAuthCookieToken<OAuthStatePayload>({
    state,
    nonce,
    codeVerifier,
    provider: "google",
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
