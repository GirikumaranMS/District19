import prisma from "@/lib/db/prisma";

export function normalizePhoneDigits(phone?: string | null): string {
  if (!phone) return "";
  const digits = phone.replace(/[^0-9]/g, "");
  return digits.length > 10 ? digits.slice(-10) : digits;
}

/**
 * Claims historical guest orders (`userId IS NULL`) whose email or normalized phone
 * matches the authenticated user's account.
 */
export async function claimGuestOrdersForUser(
  userId: string,
  email?: string | null,
  phone?: string | null
): Promise<number> {
  try {
    const cleanEmail = email?.trim().toLowerCase();
    const cleanPhone = normalizePhoneDigits(phone);

    const conditions: Array<Record<string, unknown>> = [];
    if (cleanEmail) {
      conditions.push({ guestEmail: { equals: cleanEmail, mode: "insensitive" } });
    }
    if (cleanPhone && cleanPhone.length >= 10) {
      conditions.push({ guestPhone: { contains: cleanPhone } });
    }

    if (conditions.length === 0) return 0;

    const result = await prisma.order.updateMany({
      where: {
        userId: null,
        OR: conditions,
      },
      data: { userId },
    });

    return result.count;
  } catch (err) {
    console.error("Failed to claim guest orders:", err);
    return 0;
  }
}
