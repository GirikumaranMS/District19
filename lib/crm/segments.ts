import prisma from "@/lib/db/prisma";

export type CrmSegmentKey = "NEW" | "REPEAT" | "VIP" | "INACTIVE";

export interface CrmSegmentRules {
  vipMinSpent: number;
  vipMinOrders: number;
  repeatMinOrders: number;
  inactiveDays: number;
}

export const DEFAULT_CRM_SEGMENT_RULES: CrmSegmentRules = {
  vipMinSpent: 10000,
  vipMinOrders: 5,
  repeatMinOrders: 2,
  inactiveDays: 90,
};

const STORE_SETTING_KEY = "crm_segment_rules";

function sanitizeRules(raw: Partial<CrmSegmentRules> | null | undefined): CrmSegmentRules {
  const vipMinSpent = Math.max(0, Number(raw?.vipMinSpent ?? DEFAULT_CRM_SEGMENT_RULES.vipMinSpent) || 0);
  const vipMinOrders = Math.max(1, Math.round(Number(raw?.vipMinOrders ?? DEFAULT_CRM_SEGMENT_RULES.vipMinOrders) || 1));
  const repeatMinOrders = Math.max(
    1,
    Math.round(Number(raw?.repeatMinOrders ?? DEFAULT_CRM_SEGMENT_RULES.repeatMinOrders) || 2)
  );
  const inactiveDays = Math.max(
    1,
    Math.round(Number(raw?.inactiveDays ?? DEFAULT_CRM_SEGMENT_RULES.inactiveDays) || 90)
  );
  return { vipMinSpent, vipMinOrders, repeatMinOrders, inactiveDays };
}

export async function getCrmSegmentRules(): Promise<CrmSegmentRules> {
  try {
    const row = await prisma.storeSetting.findUnique({
      where: { key: STORE_SETTING_KEY },
      select: { value: true },
    });
    if (!row?.value) return { ...DEFAULT_CRM_SEGMENT_RULES };
    const parsed = JSON.parse(row.value);
    return sanitizeRules(parsed);
  } catch {
    return { ...DEFAULT_CRM_SEGMENT_RULES };
  }
}

export async function saveCrmSegmentRules(
  input: Partial<CrmSegmentRules>
): Promise<CrmSegmentRules> {
  const next = sanitizeRules(input);
  await prisma.storeSetting.upsert({
    where: { key: STORE_SETTING_KEY },
    update: { value: JSON.stringify(next), description: "Editable CRM customer segment thresholds" },
    create: {
      key: STORE_SETTING_KEY,
      value: JSON.stringify(next),
      description: "Editable CRM customer segment thresholds",
    },
  });
  return next;
}

export function resolveCustomerSegment(
  metrics: {
    orderCount: number;
    totalSpent: number;
    lastOrderAt?: Date | string | null;
    createdAt?: Date | string | null;
    manualSegment?: string | null;
  },
  rules: CrmSegmentRules
): CrmSegmentKey {
  const manual = String(metrics.manualSegment || "").toUpperCase();
  if (manual === "NEW" || manual === "REPEAT" || manual === "VIP" || manual === "INACTIVE") {
    return manual;
  }

  const now = Date.now();
  const lastOrderMs = metrics.lastOrderAt ? new Date(metrics.lastOrderAt).getTime() : null;
  const createdMs = metrics.createdAt ? new Date(metrics.createdAt).getTime() : null;

  if (lastOrderMs && (now - lastOrderMs) / 86400000 >= rules.inactiveDays) {
    return "INACTIVE";
  }
  if (!lastOrderMs && metrics.orderCount === 0 && createdMs && (now - createdMs) / 86400000 >= rules.inactiveDays) {
    return "INACTIVE";
  }
  if (metrics.totalSpent >= rules.vipMinSpent || metrics.orderCount >= rules.vipMinOrders) {
    return "VIP";
  }
  if (metrics.orderCount >= rules.repeatMinOrders) {
    return "REPEAT";
  }
  return "NEW";
}

export function getSegmentLabel(segment: CrmSegmentKey): string {
  switch (segment) {
    case "VIP":
      return "VIP";
    case "REPEAT":
      return "Repeat";
    case "INACTIVE":
      return "Inactive";
    default:
      return "New";
  }
}
