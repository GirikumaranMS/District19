import { redirect } from "next/navigation";
import { getActiveAdminSession } from "@/lib/auth/admin-auth";

export const dynamic = "force-dynamic";

export default async function AdminIndexPage() {
  const { user } = await getActiveAdminSession().catch(() => ({ user: null }));

  if (!user) {
    redirect("/admin/login");
  }

  redirect("/admin/dashboard");
}
