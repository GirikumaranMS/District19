import prisma from "@/lib/db/prisma";

export interface LogAuditParams {
  actorId?: string;
  adminActorId?: string;
  actorEmail?: string;
  actorRole?: string;
  action: "CREATE" | "UPDATE" | "DELETE" | "STATUS_CHANGE" | "LOGIN" | "LOGOUT" | "SECURITY_LOCKOUT" | "PASSWORD_CHANGE" | "INVITE" | "DISABLE" | "REACTIVATE";
  entity:
    | "Order"
    | "Product"
    | "Stock"
    | "Coupon"
    | "ContentBlock"
    | "User"
    | "AdminUser"
    | "StoreSetting"
    | "Auth"
    | "Payment"
    | "Upload"
    | "Newsletter"
    | "Notification"
    | "PrintPricing"
    | "OAuthAccount"
    | "Session"
    | "CustomerFeedback"
    | "EmailNotificationJob"
    | "ContactMessage"
    | "FaqItem"
    | "LookbookItem"
    | "StockAlert"
    | "Category"
    | "Collection"
    | "BulkEnquiry"
    | "Review";
  entityId?: string;
  beforeState?: Record<string, any> | string | null;
  afterState?: Record<string, any> | string | null;
  ipAddress?: string;
  userAgent?: string;
}

const SENSITIVE_KEYS = [
  "password",
  "passwordhash",
  "token",
  "secret",
  "twofactorsecret",
  "recoverycodes",
  "authorization",
  "creditcard",
  "cvv",
  "apikey",
  "privatekey",
];

function redactSensitiveData(data: any): any {
  if (!data) return data;
  if (typeof data === "string") {
    try {
      const parsed = JSON.parse(data);
      return JSON.stringify(redactSensitiveData(parsed));
    } catch {
      return data;
    }
  }

  if (Array.isArray(data)) {
    return data.map(redactSensitiveData);
  }

  if (typeof data === "object") {
    const sanitized: Record<string, any> = {};
    for (const [key, val] of Object.entries(data)) {
      const lowerKey = key.toLowerCase();
      if (SENSITIVE_KEYS.some((sensitive) => lowerKey.includes(sensitive))) {
        sanitized[key] = "[REDACTED]";
      } else if (typeof val === "object" && val !== null) {
        sanitized[key] = redactSensitiveData(val);
      } else {
        sanitized[key] = val;
      }
    }
    return sanitized;
  }

  return data;
}

/**
 * Record administrative and security mutation in the PostgreSQL AuditLog table.
 * Strictly immutable: AuditLog has no API route for updates or deletions.
 * All sensitive fields (passwords, tokens, 2FA secrets) are automatically redacted.
 */
export async function createAuditLog(params: LogAuditParams) {
  try {
    const cleanBefore = redactSensitiveData(params.beforeState);
    const cleanAfter = redactSensitiveData(params.afterState);

    const beforeStateStr =
      typeof cleanBefore === "object" && cleanBefore !== null
        ? JSON.stringify(cleanBefore)
        : cleanBefore || null;

    const afterStateStr =
      typeof cleanAfter === "object" && cleanAfter !== null
        ? JSON.stringify(cleanAfter)
        : cleanAfter || null;

    // Only link actorId if it corresponds to an existing storefront User, or adminActorId for AdminUser
    let actorIdValue: string | null = null;
    if (params.actorId && !params.actorId.startsWith("system") && params.actorId !== "guest") {
      try {
        const userExists = await prisma.user.findUnique({
          where: { id: params.actorId },
          select: { id: true },
        });
        if (userExists) {
          actorIdValue = userExists.id;
        }
      } catch {}
    }

    let adminActorIdValue: string | null = null;
    const candidateAdminId = params.adminActorId || (!actorIdValue && params.actorId ? params.actorId : undefined);
    if (candidateAdminId && !candidateAdminId.startsWith("system") && candidateAdminId !== "guest") {
      try {
        const adminExists = await prisma.adminUser.findUnique({
          where: { id: candidateAdminId },
          select: { id: true },
        });
        if (adminExists) {
          adminActorIdValue = adminExists.id;
        }
      } catch {}
    }

    const log = await prisma.auditLog.create({
      data: {
        actorId: actorIdValue,
        adminActorId: adminActorIdValue,
        actorEmail: params.actorEmail || (params.actorId?.startsWith("system") ? params.actorId : null),
        actorRole: params.actorRole || (params.actorId?.startsWith("system") ? "SYSTEM" : null),
        action: params.action,
        entity: params.entity,
        entityId: params.entityId || null,
        beforeState: beforeStateStr,
        afterState: afterStateStr,
        ipAddress: params.ipAddress || null,
        userAgent: params.userAgent ? params.userAgent.substring(0, 500) : null,
      },
    });

    return log;
  } catch (error) {
    console.error("Failed to write to AuditLog table:", error);
    return null;
  }
}
