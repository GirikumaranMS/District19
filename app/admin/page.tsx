import { redirect } from "next/navigation";
import { getActiveSessionUser } from "@/lib/auth/session-server";
import { syncSupabaseUserToPrisma } from "@/lib/auth/supabase";
import { isStaffOrAbove } from "@/lib/auth/jwt";

export const dynamic = "force-dynamic";

export default async function AdminIndexPage() {
  const supabaseUser = await syncSupabaseUserToPrisma().catch(() => null);
  const sessionUser = supabaseUser ?? (await getActiveSessionUser().catch(() => null));

  if (!sessionUser || !isStaffOrAbove(sessionUser.role)) {
    redirect("/admin/login");
  }

  redirect("/admin/dashboard");
}
