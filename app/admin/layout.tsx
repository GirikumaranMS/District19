import React from "react";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Metadata } from "next";
import { getActiveSessionUser } from "@/lib/auth/session-server";
import { syncSupabaseUserToPrisma } from "@/lib/auth/supabase";
import { isManagerOrAbove, isStaffOrAbove, isSuperAdmin } from "@/lib/auth/jwt";
import { AdminShell } from "@/components/admin/AdminShell";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

const MANAGER_ONLY_PREFIXES = [
  "/admin/customers",
  "/admin/crm",
  "/admin/shipping",
  "/admin/coupons",
  "/admin/cms",
  "/admin/analytics",
  "/admin/media",
];

function AdminForbiddenView({ message, backHref, backLabel }: { message: string; backHref: string; backLabel: string }) {
  return (
    <div className="min-h-screen flex items-center justify-center p-6 text-center bg-[#070707] text-white font-mono">
      <div className="max-w-md w-full p-8 border border-red-500/40 bg-[#0f0f0f] rounded-lg shadow-2xl space-y-4">
        <span className="inline-block px-2.5 py-1 text-[11px] uppercase tracking-widest bg-red-500/15 text-red-400 rounded">
          Access Denied
        </span>
        <h1 className="text-xl font-bold uppercase tracking-wider text-white">403 Forbidden</h1>
        <p className="text-xs text-neutral-400 font-sans leading-relaxed">{message}</p>
        <div className="pt-2">
          <Link
            href={backHref}
            className="inline-block px-5 py-2.5 bg-amber-400 hover:bg-amber-300 text-[#0A0A0A] font-bold text-xs uppercase tracking-wider rounded transition-colors"
          >
            {backLabel}
          </Link>
        </div>
      </div>
    </div>
  );
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = headers().get("x-pathname") || "";
  const isLoginPage = pathname === "/admin/login" || pathname.startsWith("/admin/login");

  if (!isLoginPage) {
    const supabaseUser = await syncSupabaseUserToPrisma().catch(() => null);
    const sessionUser = supabaseUser ?? (await getActiveSessionUser().catch(() => null));
    if (!sessionUser) {
      redirect("/admin/login");
    }
    if (!isStaffOrAbove(sessionUser.role)) {
      if (pathname === "/admin") {
        redirect("/admin/login");
      }
      return (
        <AdminForbiddenView
          message="This area is restricted to authorized District19 administrators. Customer accounts cannot access /admin."
          backHref="/"
          backLabel="Return to Storefront"
        />
      );
    }
    if (pathname.startsWith("/admin/settings") && !isSuperAdmin(sessionUser.role)) {
      return (
        <AdminForbiddenView
          message="Access to Store Settings is strictly restricted to SUPER_ADMIN role."
          backHref="/admin/dashboard"
          backLabel="Return to Admin Overview"
        />
      );
    }
    if (MANAGER_ONLY_PREFIXES.some((prefix) => pathname.startsWith(prefix)) && !isManagerOrAbove(sessionUser.role)) {
      return (
        <AdminForbiddenView
          message="This section requires MANAGER or SUPER_ADMIN privileges."
          backHref="/admin/dashboard"
          backLabel="Return to Admin Overview"
        />
      );
    }
  }

  return <AdminShell>{children}</AdminShell>;
}
