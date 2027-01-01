import { PrismaClient } from "@prisma/client";

const ALLOWED_ROLES = new Set(["ADMIN", "MANAGER"]);

async function main() {
  const args = process.argv.slice(2);
  let targetEmail = "";
  let targetRole = "ADMIN";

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
    console.error("Usage: npm run admin:promote -- <email> [--role=ADMIN|MANAGER]");
    process.exit(1);
  }

  if (!ALLOWED_ROLES.has(targetRole)) {
    console.error(`Invalid role '${targetRole}'. Allowed roles: ADMIN, MANAGER.`);
    process.exit(1);
  }

  const prisma = new PrismaClient();
  try {
    const existingAdmin = await prisma.adminUser.findUnique({ where: { email: targetEmail } });

    let adminRecord;
    let previousRole = "NONE";

    if (existingAdmin) {
      if (existingAdmin.deletedAt) {
        console.error(
          `Admin account '${targetEmail}' is archived/soft-deleted. Use a different email or restore via SQL if intended.`
        );
        process.exit(1);
      }
      previousRole = existingAdmin.role;
      adminRecord = await prisma.adminUser.update({
        where: { id: existingAdmin.id },
        data: {
          role: targetRole,
          status: "ACTIVE",
          isActive: true,
          failedLoginAttempts: 0,
          lockedUntil: null,
          tokenVersion: { increment: 1 },
        },
        select: { id: true, email: true, role: true },
      });
    } else {
      const legacyUser = await prisma.user.findUnique({ where: { email: targetEmail } });
      if (!legacyUser || !legacyUser.passwordHash) {
        console.error(
          `No existing account with password found for '${targetEmail}'. Invite them via /admin/team or create an account first.`
        );
        process.exit(1);
      }

      adminRecord = await prisma.adminUser.create({
        data: {
          name: legacyUser.name,
          email: targetEmail,
          phone: legacyUser.phone,
          passwordHash: legacyUser.passwordHash,
          role: targetRole,
          status: "ACTIVE",
          isActive: true,
        },
        select: { id: true, email: true, role: true },
      });
    }

    await prisma.auditLog
      .create({
        data: {
          adminActorId: adminRecord.id,
          actorEmail: adminRecord.email,
          actorRole: adminRecord.role,
          action: "PROMOTE_ADMIN",
          entity: "AdminUser",
          entityId: adminRecord.id,
          beforeState: JSON.stringify({ role: previousRole }),
          afterState: JSON.stringify({ role: adminRecord.role }),
        },
      })
      .catch(() => {});

    console.log(`Updated admin access for '${adminRecord.email}' -> '${adminRecord.role}' cleanly.`);
    console.log("Sign in at /admin/login to start a fresh admin session.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("Admin promotion failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
