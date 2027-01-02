import React from "react";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Metadata } from "next";
import { getActiveAdminSession, hasAdminRole } from "@/lib/auth/admin-auth";
import { getActiveSessionUser } from "@/lib/auth/session-server";
import { AdminShell } from "@/components/admin/AdminShell";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

const ADMIN_ONLY_PREFIXES = [
  "/admin/orders",
  "/admin/shipping",
  "/admin/coupons",
  "/admin/analytics",
  "/admin/customers",
  "/admin/crm",
  "/admin/messages",
  "/admin/enquiries",
  "/admin/feedback",
  "/admin/cms",
  "/admin/emails",
  "/admin/settings",
  "/admin/team",
  "/admin/audit",
];

function AdminForbiddenView({
  message,
  backHref,
  backLabel,
}: {
  message: string;
  backHref: string;
  backLabel: string;
}) {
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
  const isPublicAdminPage =
    pathname === "/admin/login" ||
    pathname.startsWith("/admin/login/") ||
    pathname === "/admin/invite" ||
    pathname.startsWith("/admin/invite/") ||
    pathname === "/admin/forgot-password" ||
    pathname.startsWith("/admin/forgot-password/");

  if (isPublicAdminPage) {
    return <AdminShell initialAdmin={null}>{children}</AdminShell>;
  }

  const { user: adminUser } = await getActiveAdminSession().catch(() => ({ user: null }));

  if (!adminUser) {
    const storeCustomer = await getActiveSessionUser().catch(() => null);
    if (storeCustomer && pathname !== "/admin") {
      return (
        <AdminForbiddenView
          message="This area is restricted to authorized District19 administrators and catalog managers. Customer accounts cannot access /admin."
          backHref="/"
          backLabel="Return to Storefront"
        />
      );
    }
    redirect("/admin/login");
  }

  if (
    ADMIN_ONLY_PREFIXES.some((prefix) => pathname.startsWith(prefix)) &&
    !hasAdminRole(adminUser.role, "ADMIN")
  ) {
    return (
      <AdminForbiddenView
        message="This section requires Admin privileges. Manager access is scoped to Catalog (Products, Categories, Variants, Sizes, Inventory, and Media Library)."
        backHref="/admin/dashboard"
        backLabel="Return to Dashboard"
      />
    );
  }

  return (
    <AdminShell
      initialAdmin={{
        id: adminUser.id,
        name: adminUser.name,
        email: adminUser.email,
        role: adminUser.role,
        twoFactorEnabled: adminUser.twoFactorEnabled,
      }}
    >
      {children}
    </AdminShell>
  );
}
