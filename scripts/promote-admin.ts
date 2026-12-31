import { PrismaClient } from "@prisma/client";

const ALLOWED_ROLES = new Set(["SUPER_ADMIN", "ADMIN", "MANAGER", "STAFF"]);

async function main() {
  const args = process.argv.slice(2);
  let targetEmail = "";
  let targetRole = "SUPER_ADMIN";

  for (const arg of args) {
    if (arg.startsWith("--role=")) {
      targetRole = arg.slice("--role=".length).trim().toUpperCase();
    } else if (!arg.startsWith("--") && !targetEmail) {
      targetEmail = arg.trim().toLowerCase();
    }
  }

  if (!targetEmail && process.env.ADMIN_EMAIL) {
    targetEmail = process.env.ADMIN_EMAIL.trim().toLowerCase();
  }

  if (!targetEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
    console.error("Usage: npm run admin:promote -- <existing-user-email> [--role=SUPER_ADMIN|ADMIN|MANAGER|STAFF]");
    process.exit(1);
  }

  if (!ALLOWED_ROLES.has(targetRole)) {
    console.error(`Invalid role '${targetRole}'. Allowed roles: SUPER_ADMIN, ADMIN, MANAGER, STAFF.`);
    process.exit(1);
  }

  const prisma = new PrismaClient();
  try {
    const user = await prisma.user.findUnique({ where: { email: targetEmail } });
    if (!user) {
      console.error(
        `No existing user found with email '${targetEmail}'. Create/sign up the account first, then re-run this script.`
      );
      process.exit(1);
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        role: targetRole,
        isActive: true,
        failedLoginAttempts: 0,
        lockedUntil: null,
        tokenVersion: { increment: 1 },
      },
      select: { id: true, email: true, role: true },
    });

    await prisma.auditLog
      .create({
        data: {
          actorId: updated.id,
          actorEmail: updated.email,
          actorRole: updated.role,
          action: "PROMOTE_ADMIN",
          entity: "User",
          entityId: updated.id,
          beforeState: JSON.stringify({ role: user.role }),
          afterState: JSON.stringify({ role: updated.role }),
        },
      })
      .catch(() => {});

    console.log(`Promoted '${updated.email}' from '${user.role}' to '${updated.role}' cleanly.`);
    console.log("Sign in at /admin/login to start a fresh admin session.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("Admin promotion failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
