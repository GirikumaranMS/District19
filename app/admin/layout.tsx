import React from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Metadata } from "next";
import { getActiveSessionUser } from "@/lib/auth/session-server";
import { isManagerOrAbove, isStaffOrAbove, isSuperAdmin } from "@/lib/auth/jwt";
import { AdminShell } from "@/components/admin/AdminShell";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

const MANAGER_ONLY_PREFIXES = [
  "/admin/customers",
  "/admin/coupons",
  "/admin/cms",
  "/admin/analytics",
  "/admin/media",
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = headers().get("x-pathname") || "";
  const isLoginPage = pathname === "/admin/login" || pathname.startsWith("/admin/login");

  if (!isLoginPage) {
    const sessionUser = await getActiveSessionUser();
    if (!sessionUser || !isStaffOrAbove(sessionUser.role)) {
      redirect("/admin/login");
    }
    if (pathname.startsWith("/admin/settings") && !isSuperAdmin(sessionUser.role)) {
      redirect("/admin");
    }
    if (MANAGER_ONLY_PREFIXES.some((prefix) => pathname.startsWith(prefix)) && !isManagerOrAbove(sessionUser.role)) {
      redirect("/admin");
    }
  }

  return <AdminShell>{children}</AdminShell>;
}
