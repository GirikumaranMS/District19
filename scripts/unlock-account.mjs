import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const email = process.argv[2];
  if (!email) {
    console.error("Usage: node scripts/unlock-account.mjs <email>");
    process.exit(1);
  }

  const cleanEmail = email.toLowerCase().trim();
  console.log(`Unlocking account and resetting rate limits for: ${cleanEmail}`);

  // 1. Reset user lock
  const user = await prisma.user.updateMany({
    where: { email: cleanEmail },
    data: {
      failedLoginAttempts: 0,
      lockedUntil: null,
      isActive: true,
    },
  });

  // 2. Clear rate limit attempts in PostgreSQL
  await prisma.rateLimitAttempt.deleteMany({
    where: {
      OR: [
        { key: `email:${cleanEmail}` },
        { key: { startsWith: "ip:" } }, // Option to clear IP locks if needed
      ],
    },
  });

  console.log(`Successfully unlocked ${user.count} user record(s) and cleared rate limits.`);
}

main()
  .catch((e) => {
    console.error("Unlock error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
