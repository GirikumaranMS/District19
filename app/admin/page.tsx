import { redirect } from "next/navigation";
import { getActiveSessionUser } from "@/lib/auth/session-server";
import { syncSupabaseUserToPrisma } from "@/lib/auth/supabase";
import { isStaffOrAbove } from "@/lib/auth/jwt";

export const dynamic = "force-dynamic";

export default async function AdminIndexPage() {
  const supabaseUser = await syncSupabaseUserToPrisma().catch(() => null);
  const sessionUser = supabaseUser ?? (await getActiveSessionUser().catch(() => null));

  if (!sessionUser) {
    redirect("/admin/login");
  }

  if (isStaffOrAbove(sessionUser.role)) {
    redirect("/admin/dashboard");
  }

  // Non-staff customers receive 403 via AdminLayout / middleware
  return null;
}
