import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import type { User } from "@prisma/client";
import prisma from "@/lib/db/prisma";
import { claimGuestOrdersForUser } from "@/lib/auth/claim-guest-orders";

const STAFF_ROLES = new Set(["SUPER_ADMIN", "ADMIN", "MANAGER", "STAFF"]);

export function isStaffRole(role: string | null | undefined): boolean {
  return Boolean(role && STAFF_ROLES.has(role.toUpperCase()));
}

export function getSupabaseServerConfig(): { url: string | undefined; anonKey: string | undefined } {
  return {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL,
    anonKey:
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.SUPABASE_ANON_KEY,
  };
}

export function isSupabaseAuthConfigured(): boolean {
  const { url, anonKey } = getSupabaseServerConfig();
  return Boolean(url && anonKey);
}

export function createSupabaseServerClient() {
  const { url, anonKey } = getSupabaseServerConfig();
  if (!url || !anonKey) {
    return null;
  }

  let cookieStore: ReturnType<typeof cookies>;
  try {
    cookieStore = cookies();
  } catch {
    return null;
  }

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Called inside a Server Component where mutating cookies is not allowed
        }
      },
    },
  });
}

export function createSupabaseAdminClient() {
  const { url } = getSupabaseServerConfig();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Links or creates a Prisma `User` record from a verified Supabase Auth user object.
 */
export async function syncSupabaseUserRecord(sbUser: {
  id: string;
  email?: string;
  email_confirmed_at?: string | null;
  confirmed_at?: string | null;
  user_metadata?: Record<string, any>;
  app_metadata?: Record<string, any>;
}): Promise<User | null> {
  const existingBySub = await prisma.user.findUnique({
    where: { supabaseUserId: sbUser.id },
  });
  if (existingBySub) {
    return existingBySub;
  }

  const email = sbUser.email?.toLowerCase().trim();
  if (!email) {
    return null;
  }

  const fullName =
    String(
      sbUser.user_metadata?.full_name ||
      sbUser.user_metadata?.name ||
      email.split("@")[0]
    ).trim() || "District19 Member";

  const avatar =
    (sbUser.user_metadata?.avatar_url as string | undefined) ||
    (sbUser.user_metadata?.picture as string | undefined) ||
    null;

  const provider = String(sbUser.app_metadata?.provider || "supabase");
  const emailVerified = Boolean(sbUser.email_confirmed_at || sbUser.confirmed_at);

  const existingByEmail = await prisma.user.findUnique({
    where: { email },
  });

  let linkedUser: User;
  if (existingByEmail) {
    // Do not auto-merge an existing account based on an unverified OAuth/email claim.
    if (!emailVerified) {
      return null;
    }
    linkedUser = await prisma.user.update({
      where: { id: existingByEmail.id },
      data: {
        supabaseUserId: sbUser.id,
        emailVerified: true,
        avatar: existingByEmail.avatar || avatar,
        lastLoginAt: new Date(),
        lastLoginMethod: provider,
      },
    });
  } else {
    linkedUser = await prisma.user.create({
      data: {
        supabaseUserId: sbUser.id,
        email,
        name: fullName,
        avatar,
        emailVerified,
        role: "CUSTOMER",
        lastLoginAt: new Date(),
        lastLoginMethod: provider,
      },
    });
  }

  if (emailVerified) {
    await claimGuestOrdersForUser(linkedUser.id, linkedUser.email, linkedUser.phone).catch(
      () => { }
    );
  }

  return linkedUser;
}

/**
 * Resolves the authenticated Supabase Auth user (`auth.getUser()`) and links or
 * creates the matching Prisma `User` record (matching by `supabaseUserId` first, then email).
 */
export async function syncSupabaseUserToPrisma(): Promise<User | null> {
  const supabase = createSupabaseServerClient();
  if (!supabase) return null;

  const {
    data: { user: sbUser },
    error,
  } = await supabase.auth.getUser();

  if (error || !sbUser) {
    return null;
  }

  return syncSupabaseUserRecord(sbUser);
}
