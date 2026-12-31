import { describe, it, expect, beforeAll, afterAll, vi, beforeEach } from "vitest";
import prisma from "@/lib/db/prisma";

const { mockExchangeCodeForSession, mockGetUser, mockSignOut, mockSignInWithOAuth } = vi.hoisted(() => ({
  mockExchangeCodeForSession: vi.fn(),
  mockGetUser: vi.fn(),
  mockSignOut: vi.fn(),
  mockSignInWithOAuth: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: () => ({
    getAll: () => [],
    set: vi.fn(),
  }),
  headers: () => new Map<string, string>(),
}));

vi.mock("@supabase/ssr", () => ({
  createServerClient: vi.fn(() => ({
    auth: {
      exchangeCodeForSession: mockExchangeCodeForSession,
      getUser: mockGetUser,
      signOut: mockSignOut,
      signInWithOAuth: mockSignInWithOAuth,
    },
  })),
}));

import { GET as authCallbackGet } from "@/app/auth/callback/route";
import { GET as googleOAuthStartGet } from "@/app/api/auth/oauth/google/route";
import { POST as loginPost } from "@/app/api/auth/login/route";
import { isSupabaseAuthConfigured, isStaffRole } from "@/lib/auth/supabase";
import { getAppBaseUrl } from "@/lib/auth/oauth";

describe("Supabase Auth & Google OAuth Callback Flow", () => {
  const uniqueSuffix = Date.now();
  const googleSubId = `sb-google-${uniqueSuffix}`;
  const googleEmail = `google-buyer-${uniqueSuffix}@district19.in`;
  const linkedEmail = `linked-buyer-${uniqueSuffix}@district19.in`;
  const linkedSubId = `sb-linked-${uniqueSuffix}`;
  const unverifiedEmail = `unverified-${uniqueSuffix}@district19.in`;
  const unverifiedSubId = `sb-unverified-${uniqueSuffix}`;
  const disabledEmail = `disabled-${uniqueSuffix}@district19.in`;
  const disabledSubId = `sb-disabled-${uniqueSuffix}`;

  const createdUserIds: string[] = [];

  const origUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const origAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  beforeAll(async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://bynabngloabjgqezpnlf.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "test-anon-key-placeholder";

    const linkedExisting = await prisma.user.create({
      data: {
        name: "Existing Customer",
        email: linkedEmail,
        role: "CUSTOMER",
        isActive: true,
        emailVerified: true,
      },
    });
    createdUserIds.push(linkedExisting.id);

    const unverifiedTarget = await prisma.user.create({
      data: {
        name: "Protected Account",
        email: unverifiedEmail,
        role: "CUSTOMER",
        isActive: true,
        emailVerified: true,
      },
    });
    createdUserIds.push(unverifiedTarget.id);

    const disabledExisting = await prisma.user.create({
      data: {
        name: "Suspended Account",
        email: disabledEmail,
        supabaseUserId: disabledSubId,
        role: "CUSTOMER",
        isActive: false,
        emailVerified: true,
      },
    });
    createdUserIds.push(disabledExisting.id);
  });

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://bynabngloabjgqezpnlf.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "test-anon-key-placeholder";
  });

  afterAll(async () => {
    if (origUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = origUrl;

    if (origAnon === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = origAnon;

    const users = await prisma.user.findMany({
      where: {
        OR: [
          { id: { in: createdUserIds } },
          { email: { in: [googleEmail, linkedEmail, unverifiedEmail, disabledEmail] } },
        ],
      },
      select: { id: true },
    });
    const ids = users.map((u) => u.id);
    if (ids.length > 0) {
      await prisma.session.deleteMany({ where: { userId: { in: ids } } });
      await prisma.user.deleteMany({ where: { id: { in: ids } } });
    }
  });

  it("reports Supabase configuration readiness accurately", () => {
    expect(isSupabaseAuthConfigured()).toBe(true);
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    expect(isSupabaseAuthConfigured()).toBe(false);
    expect(isStaffRole("SUPER_ADMIN")).toBe(true);
    expect(isStaffRole("ADMIN")).toBe(true);
    expect(isStaffRole("CUSTOMER")).toBe(false);
  });

  it("prefers the active request host over a stale AUTH_REDIRECT_URL for OAuth redirects", () => {
    const prevRedirectUrl = process.env.AUTH_REDIRECT_URL;
    process.env.AUTH_REDIRECT_URL = "https://district19.vercel.app";
    try {
      const req = new Request("http://127.0.0.1:3000/api/auth/oauth/google", {
        headers: {
          "x-forwarded-host": "district19-git-main.vercel.app",
          "x-forwarded-proto": "https",
        },
      });
      expect(getAppBaseUrl(req)).toBe("https://district19-git-main.vercel.app");
    } finally {
      if (prevRedirectUrl === undefined) delete process.env.AUTH_REDIRECT_URL;
      else process.env.AUTH_REDIRECT_URL = prevRedirectUrl;
    }
  });

  it("redirects safely when OAuth returns an error query param", async () => {
    const res = await authCallbackGet(
      new Request("http://localhost:3000/auth/callback?error=access_denied&next=/customize")
    );
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      "http://localhost:3000/login?oauth_error=access_denied&redirect=%2Fcustomize"
    );
  });

  it("creates a Prisma user, links supabaseUserId, and attaches d19_token cookie on Google callback", async () => {
    mockExchangeCodeForSession.mockResolvedValueOnce({ error: null });
    mockGetUser.mockResolvedValueOnce({
      error: null,
      data: {
        user: {
          id: googleSubId,
          email: googleEmail,
          email_confirmed_at: new Date().toISOString(),
          user_metadata: {
            full_name: "Arjun Google",
            avatar_url: "https://example.com/avatar.png",
          },
          app_metadata: {
            provider: "google",
          },
        },
      },
    });

    const res = await authCallbackGet(
      new Request("http://localhost:3000/auth/callback?code=pkce-code-123&next=/shop")
    );

    expect(mockExchangeCodeForSession).toHaveBeenCalledWith("pkce-code-123");
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/shop");
    expect(res.headers.get("set-cookie")).toContain("d19_token=");

    const dbUser = await prisma.user.findUnique({ where: { supabaseUserId: googleSubId } });
    expect(dbUser).toBeTruthy();
    expect(dbUser?.email).toBe(googleEmail);
    expect(dbUser?.emailVerified).toBe(true);
    expect(dbUser?.lastLoginMethod).toBe("google");
    if (dbUser) createdUserIds.push(dbUser.id);
  });

  it("links an existing Prisma account by verified email without creating duplicates", async () => {
    mockExchangeCodeForSession.mockResolvedValueOnce({ error: null });
    mockGetUser.mockResolvedValueOnce({
      error: null,
      data: {
        user: {
          id: linkedSubId,
          email: linkedEmail,
          email_confirmed_at: new Date().toISOString(),
          user_metadata: { name: "Existing Customer" },
          app_metadata: { provider: "google" },
        },
      },
    });

    const res = await authCallbackGet(
      new Request("http://localhost:3000/auth/callback?code=pkce-link&next=/account")
    );

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/account");

    const users = await prisma.user.findMany({ where: { email: linkedEmail } });
    expect(users).toHaveLength(1);
    expect(users[0].supabaseUserId).toBe(linkedSubId);
  });

  it("refuses automatic account merging when an email claim is unverified", async () => {
    mockExchangeCodeForSession.mockResolvedValueOnce({ error: null });
    mockGetUser.mockResolvedValueOnce({
      error: null,
      data: {
        user: {
          id: unverifiedSubId,
          email: unverifiedEmail,
          email_confirmed_at: null,
          user_metadata: { name: "Attacker" },
          app_metadata: { provider: "facebook" },
        },
      },
    });

    const res = await authCallbackGet(
      new Request("http://localhost:3000/auth/callback?code=pkce-unverified&next=/account")
    );

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toContain("oauth_error=invalid_profile");

    const untouched = await prisma.user.findUnique({ where: { email: unverifiedEmail } });
    expect(untouched?.supabaseUserId).toBeNull();
  });

  it("blocks deactivated accounts and calls supabase signOut", async () => {
    mockExchangeCodeForSession.mockResolvedValueOnce({ error: null });
    mockSignOut.mockResolvedValueOnce({ error: null });
    mockGetUser.mockResolvedValueOnce({
      error: null,
      data: {
        user: {
          id: disabledSubId,
          email: disabledEmail,
          email_confirmed_at: new Date().toISOString(),
          user_metadata: { name: "Suspended Account" },
          app_metadata: { provider: "google" },
        },
      },
    });

    const res = await authCallbackGet(
      new Request("http://localhost:3000/auth/callback?code=pkce-disabled")
    );

    expect(mockSignOut).toHaveBeenCalledTimes(1);
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/login?oauth_error=account_disabled");
    expect(res.headers.get("set-cookie") || "").not.toContain("d19_token=");
  });

  it("initiates Supabase PKCE OAuth server-side from /api/auth/oauth/google when Supabase env exists", async () => {
    mockSignInWithOAuth.mockResolvedValueOnce({
      error: null,
      data: {
        url: "https://bynabngloabjgqezpnlf.supabase.co/auth/v1/authorize?provider=google",
      },
    });

    const res = await googleOAuthStartGet(
      new Request("http://127.0.0.1:3000/api/auth/oauth/google?redirect=/checkout", {
        headers: {
          "x-forwarded-host": "district19.in",
          "x-forwarded-proto": "https",
        },
      })
    );

    expect(mockSignInWithOAuth).toHaveBeenCalledWith({
      provider: "google",
      options: {
        redirectTo: "https://district19.in/auth/callback?next=%2Fcheckout",
        queryParams: { access_type: "offline", prompt: "select_account" },
      },
    });
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      "https://bynabngloabjgqezpnlf.supabase.co/auth/v1/authorize?provider=google"
    );
  });

  it("redirects gracefully to callback_failed instead of throwing HTTP 500 on unexpected callback errors", async () => {
    mockExchangeCodeForSession.mockRejectedValueOnce(new Error("Simulated network drop"));

    const res = await authCallbackGet(
      new Request("http://127.0.0.1:3000/auth/callback?code=err-code&next=/", {
        headers: {
          "x-forwarded-host": "district19.in",
          "x-forwarded-proto": "https",
        },
      })
    );

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      "https://district19.in/login?oauth_error=callback_failed&redirect=%2F"
    );
  });

  it("tells unregistered email login attempts to create an account first (ACCOUNT_NOT_FOUND)", async () => {
    const res = await loginPost(
      new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          origin: "http://localhost:3000",
        },
        body: JSON.stringify({
          email: `no-account-${Date.now()}@district19.in`,
          password: "SomePassword123",
        }),
      })
    );

    expect(res.status).toBe(404);
    const data = await res.json();
    expect(data.code).toBe("ACCOUNT_NOT_FOUND");
    expect(data.message).toContain("create an account first");
  });
});
