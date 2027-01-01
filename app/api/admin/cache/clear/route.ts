import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdminOnly } from "@/lib/auth/admin-auth";
import { validateCsrf } from "@/lib/security/csrf";
import { flushAllDistrictCaches, getRedisHealthInfo } from "@/lib/cache/redis";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  const health = await getRedisHealthInfo();
  return NextResponse.json(
    { success: true, redis: health },
    { headers: { "Cache-Control": "no-store, private" } }
  );
}

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  const deletedKeys = await flushAllDistrictCaches();
  try {
    revalidatePath("/", "layout");
    revalidatePath("/shop");
    revalidatePath("/collections");
  } catch {}

  return NextResponse.json(
    {
      success: true,
      deletedKeys,
      message: `Cleared ${deletedKeys} cached Redis key(s) and triggered Next.js path revalidation.`,
    },
    { headers: { "Cache-Control": "no-store, private" } }
  );
}
