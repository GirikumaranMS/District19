import { auth, currentUser } from "@clerk/nextjs/server";
import type { User } from "@prisma/client";
import prisma from "@/lib/db/prisma";

const STAFF_ROLES = new Set(["SUPER_ADMIN", "MANAGER", "STAFF"]);

export function isStaffRole(role: string | null | undefined): boolean {
  return Boolean(role && STAFF_ROLES.has(role.toUpperCase()));
}

/**
 * Resolves the signed-in Clerk user and syncs/links them cleanly to Prisma `User`.
 * Legacy PostgreSQL users matched by lowercase email automatically receive their `clerkId`.
 */
export async function syncClerkUserToPrisma(): Promise<User | null> {
  const { userId } = await auth();
  if (!userId) return null;

  const existingByClerk = await prisma.user.findUnique({
    where: { clerkId: userId },
  });
  if (existingByClerk) {
    return existingByClerk;
  }

  const clerkProfile = await currentUser();
  if (!clerkProfile) return null;

  const primaryEmail =
    clerkProfile.emailAddresses
      .find((e) => e.id === clerkProfile.primaryEmailAddressId)
      ?.emailAddress?.toLowerCase()
      .trim() ||
    clerkProfile.emailAddresses[0]?.emailAddress?.toLowerCase().trim();

  if (!primaryEmail) {
    return null;
  }

  const fullName =
    [clerkProfile.firstName, clerkProfile.lastName].filter(Boolean).join(" ").trim() ||
    clerkProfile.username ||
    primaryEmail.split("@")[0];

  const existingByEmail = await prisma.user.findUnique({
    where: { email: primaryEmail },
  });

  if (existingByEmail) {
    return prisma.user.update({
      where: { id: existingByEmail.id },
      data: {
        clerkId: userId,
        emailVerified: true,
        avatar: existingByEmail.avatar || clerkProfile.imageUrl || null,
        lastLoginAt: new Date(),
        lastLoginMethod: "clerk",
      },
    });
  }

  const clerkRoleMeta =
    typeof clerkProfile.publicMetadata?.role === "string"
      ? clerkProfile.publicMetadata.role.toUpperCase()
      : null;
  const initialRole = clerkRoleMeta && STAFF_ROLES.has(clerkRoleMeta) ? clerkRoleMeta : "CUSTOMER";

  return prisma.user.create({
    data: {
      clerkId: userId,
      email: primaryEmail,
      name: fullName,
      avatar: clerkProfile.imageUrl || null,
      emailVerified: true,
      role: initialRole,
      lastLoginAt: new Date(),
      lastLoginMethod: "clerk",
    },
  });
}

export async function requireClerkUser(): Promise<User> {
  const user = await syncClerkUserToPrisma();
  if (!user || !user.isActive) {
    throw new Error("UNAUTHORIZED");
  }
  return user;
}

export async function requireClerkAdmin(): Promise<User> {
  const user = await requireClerkUser();
  if (!isStaffRole(user.role)) {
    throw new Error("FORBIDDEN");
  }
  return user;
}
