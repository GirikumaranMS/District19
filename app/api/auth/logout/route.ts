import { NextResponse } from "next/server";

export async function POST() {
  const response = NextResponse.json({ success: true });
  const cookieDomain = process.env.COOKIE_DOMAIN || undefined;

  response.cookies.set("d19_token", "", {
    httpOnly: true,
    expires: new Date(0),
    path: "/",
    ...(cookieDomain ? { domain: cookieDomain } : {}),
  });
  return response;
}
