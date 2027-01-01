import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminOnly } from "@/lib/auth/admin-auth";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";
import { getCrmSegmentRules, saveCrmSegmentRules } from "@/lib/crm/segments";

export const dynamic = "force-dynamic";

const rulesSchema = z.object({
  vipMinSpent: z.coerce.number().finite().min(0).max(10000000),
  vipMinOrders: z.coerce.number().int().min(1).max(1000),
  repeatMinOrders: z.coerce.number().int().min(1).max(1000),
  inactiveDays: z.coerce.number().int().min(1).max(3650),
});

export async function GET(req: Request) {
  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  const rules = await getCrmSegmentRules();
  return NextResponse.json({ rules }, { headers: { "Cache-Control": "no-store" } });
}

export async function PUT(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json().catch(() => null);
  const parsed = rulesSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message || "Invalid CRM rules." },
      { status: 400 }
    );
  }

  const prev = await getCrmSegmentRules();
  const saved = await saveCrmSegmentRules(parsed.data);

  await createAuditLog({
    adminActorId: auth.user.adminUserId,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: "UPDATE",
    entity: "StoreSetting",
    entityId: "crm_segment_rules",
    beforeState: prev,
    afterState: saved,
  });

  return NextResponse.json({ rules: saved }, { headers: { "Cache-Control": "no-store" } });
}
