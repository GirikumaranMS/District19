import prisma from "@/lib/db/prisma";

export interface LogAuditParams {
  actorId?: string;
  actorEmail?: string;
  actorRole?: string;
  action: "CREATE" | "UPDATE" | "DELETE" | "STATUS_CHANGE" | "LOGIN" | "LOGOUT" | "SECURITY_LOCKOUT";
  entity: "Order" | "Product" | "Stock" | "Coupon" | "ContentBlock" | "User" | "StoreSetting" | "Auth";
  entityId?: string;
  beforeState?: Record<string, any> | string | null;
  afterState?: Record<string, any> | string | null;
  ipAddress?: string;
  userAgent?: string;
}

/**
 * Record administrative and security mutation in the PostgreSQL AuditLog table
 */
export async function createAuditLog(params: LogAuditParams) {
  try {
    const beforeStateStr =
      typeof params.beforeState === "object" && params.beforeState !== null
        ? JSON.stringify(params.beforeState)
        : params.beforeState || null;

    const afterStateStr =
      typeof params.afterState === "object" && params.afterState !== null
        ? JSON.stringify(params.afterState)
        : params.afterState || null;

    const log = await prisma.auditLog.create({
      data: {
        actorId: params.actorId || null,
        actorEmail: params.actorEmail || null,
        actorRole: params.actorRole || null,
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
