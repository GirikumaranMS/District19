import prisma from "@/lib/db/prisma";

interface AttemptRecord {
  count: number;
  firstAttemptTime: number;
  lockedUntil?: number;
}

const memoryStore = new Map<string, AttemptRecord>();
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000; // 15 minutes

function cleanupOldRecords() {
  const now = Date.now();
  memoryStore.forEach((record, key) => {
    if (record.lockedUntil && record.lockedUntil < now) {
      memoryStore.delete(key);
    } else if (now - record.firstAttemptTime > WINDOW_MS && (!record.lockedUntil || record.lockedUntil < now)) {
      memoryStore.delete(key);
    }
  });
}

/**
 * Check if the given identifier (email or IP) is currently rate-limited or locked out.
 */
export async function checkRateLimit(
  email: string,
  ip: string
): Promise<{ isLocked: boolean; remainingAttempts: number; retryAfterSeconds?: number; message?: string }> {
  cleanupOldRecords();
  const now = Date.now();

  const ipKey = `ip:${ip}`;
  const emailKey = `email:${email.toLowerCase().trim()}`;

  // 1. Check in-memory store for IP
  const ipRecord = memoryStore.get(ipKey);
  if (ipRecord?.lockedUntil && ipRecord.lockedUntil > now) {
    const retryAfterSeconds = Math.ceil((ipRecord.lockedUntil - now) / 1000);
    return {
      isLocked: true,
      remainingAttempts: 0,
      retryAfterSeconds,
      message: `Too many failed attempts from your network. Please wait ${Math.ceil(
        retryAfterSeconds / 60
      )} minute(s) before retrying.`,
    };
  }

  // 2. Check in-memory store for Email
  const emailRecord = memoryStore.get(emailKey);
  if (emailRecord?.lockedUntil && emailRecord.lockedUntil > now) {
    const retryAfterSeconds = Math.ceil((emailRecord.lockedUntil - now) / 1000);
    return {
      isLocked: true,
      remainingAttempts: 0,
      retryAfterSeconds,
      message: `Account is temporarily locked due to 5 consecutive failed login attempts. Please wait ${Math.ceil(
        retryAfterSeconds / 60
      )} minute(s) before retrying.`,
    };
  }

  // 3. Check persistent database lockout on User record
  try {
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
      select: { failedLoginAttempts: true, lockedUntil: true },
    });

    if (user?.lockedUntil && user.lockedUntil.getTime() > now) {
      const retryAfterSeconds = Math.ceil((user.lockedUntil.getTime() - now) / 1000);
      return {
        isLocked: true,
        remainingAttempts: 0,
        retryAfterSeconds,
        message: `Account is temporarily locked due to 5 consecutive failed login attempts. Please wait ${Math.ceil(
          retryAfterSeconds / 60
        )} minute(s) before retrying.`,
      };
    }

    const currentAttempts = Math.max(ipRecord?.count || 0, user?.failedLoginAttempts || 0);
    const remainingAttempts = Math.max(0, MAX_ATTEMPTS - currentAttempts);

    return {
      isLocked: false,
      remainingAttempts,
    };
  } catch (err) {
    console.error("Rate limiter DB lookup error:", err);
    return { isLocked: false, remainingAttempts: MAX_ATTEMPTS };
  }
}

/**
 * Record a failed login attempt for both IP and email
 */
export async function recordFailedAttempt(
  email: string,
  ip: string
): Promise<{ isLocked: boolean; remainingAttempts: number; retryAfterSeconds?: number; message?: string }> {
  const now = Date.now();
  const cleanEmail = email.toLowerCase().trim();
  const ipKey = `ip:${ip}`;
  const emailKey = `email:${cleanEmail}`;

  // Update memory store for IP
  const ipRecord = memoryStore.get(ipKey) || { count: 0, firstAttemptTime: now };
  ipRecord.count += 1;
  if (ipRecord.count >= MAX_ATTEMPTS) {
    ipRecord.lockedUntil = now + WINDOW_MS;
  }
  memoryStore.set(ipKey, ipRecord);

  // Update memory store for Email
  const emailRecord = memoryStore.get(emailKey) || { count: 0, firstAttemptTime: now };
  emailRecord.count += 1;
  if (emailRecord.count >= MAX_ATTEMPTS) {
    emailRecord.lockedUntil = now + WINDOW_MS;
  }
  memoryStore.set(emailKey, emailRecord);

  // Update database record for user if exists
  let dbFailedAttempts = 1;
  try {
    const user = await prisma.user.findUnique({
      where: { email: cleanEmail },
      select: { id: true, failedLoginAttempts: true },
    });

    if (user) {
      dbFailedAttempts = user.failedLoginAttempts + 1;
      const lockedUntilDate = dbFailedAttempts >= MAX_ATTEMPTS ? new Date(now + WINDOW_MS) : null;

      await prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: dbFailedAttempts,
          lockedUntil: lockedUntilDate,
        },
      });
    }
  } catch (err) {
    console.error("Failed to update user failedLoginAttempts in DB:", err);
  }

  const maxCount = Math.max(ipRecord.count, dbFailedAttempts);
  if (maxCount >= MAX_ATTEMPTS) {
    return {
      isLocked: true,
      remainingAttempts: 0,
      retryAfterSeconds: Math.ceil(WINDOW_MS / 1000),
      message:
        "Account is temporarily locked due to 5 consecutive failed login attempts. Please wait 15 minutes before retrying.",
    };
  }

  return {
    isLocked: false,
    remainingAttempts: Math.max(0, MAX_ATTEMPTS - maxCount),
    message: `Invalid credentials. ${MAX_ATTEMPTS - maxCount} attempt(s) remaining before account lockout.`,
  };
}

/**
 * Reset failed attempts upon successful authentication
 */
export async function resetFailedAttempts(email: string, ip: string) {
  const cleanEmail = email.toLowerCase().trim();
  memoryStore.delete(`ip:${ip}`);
  memoryStore.delete(`email:${cleanEmail}`);

  try {
    await prisma.user.updateMany({
      where: { email: cleanEmail },
      data: {
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
    });
  } catch (err) {
    console.error("Failed to reset failedLoginAttempts in DB:", err);
  }
}
