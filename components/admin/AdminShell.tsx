"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  Boxes,
  ShoppingCart,
  Users,
  TicketPercent,
  Sliders,
  BarChart3,
  Image as ImageIcon,
  Settings,
  ExternalLink,
  LogOut,
  Menu,
  X,
  Sun,
  Moon,
  ChevronRight,
  ShieldCheck,
  ShieldAlert,
  MessageSquare,
} from "lucide-react";
import { useAuth } from "@/lib/store/auth-context";
import { AdminThemeProvider, useAdminTheme } from "@/lib/store/admin-theme-context";

function AdminShellInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading, logout, isAdmin } = useAuth();
  const { toggleTheme, isLight } = useAdminTheme();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const isLoginPage = pathname === "/admin/login";

  useEffect(() => {
    if (!isLoginPage && !isLoading && (!user || !isAdmin)) {
      router.push("/admin/login");
    }
  }, [user, isLoading, isAdmin, router, isLoginPage]);

  if (isLoginPage) {
    return <>{children}</>;
  }

  if (isLoading) {
    return (
      <div
        className={`min-h-screen flex items-center justify-center text-xs font-mono tracking-widest ${
          isLight ? "bg-[#F4F5F7] text-amber-600" : "bg-[#070707] text-amber-400"
        }`}
      >
        VERIFYING DISTRICT ADMIN PRIVILEGES...
      </div>
    );
  }

  if (!user || !isAdmin) return null;

  const isSuperAdmin = user.role === "SUPER_ADMIN";
  const isAdminOnly = ["SUPER_ADMIN", "ADMIN"].includes(user.role);
  const isManagerOrAbove = ["SUPER_ADMIN", "ADMIN", "MANAGER"].includes(user.role);

  const allNavLinks = [
    { name: "Overview", href: "/admin/dashboard", icon: LayoutDashboard, minRole: "STAFF" },
    { name: "Products", href: "/admin/products", icon: Package, minRole: "STAFF" },
    { name: "Inventory", href: "/admin/inventory", icon: Boxes, minRole: "STAFF" },
    { name: "Orders", href: "/admin/orders", icon: ShoppingCart, minRole: "STAFF" },
    { name: "Customers", href: "/admin/customers", icon: Users, minRole: "MANAGER" },
    { name: "Feedback", href: "/admin/feedback", icon: MessageSquare, minRole: "ADMIN" },
    { name: "Coupons", href: "/admin/coupons", icon: TicketPercent, minRole: "MANAGER" },
    { name: "Homepage CMS", href: "/admin/cms", icon: Sliders, minRole: "MANAGER" },
    { name: "Analytics", href: "/admin/analytics", icon: BarChart3, minRole: "MANAGER" },
    { name: "Media Library", href: "/admin/media", icon: ImageIcon, minRole: "MANAGER" },
    { name: "Store Settings", href: "/admin/settings", icon: Settings, minRole: "SUPER_ADMIN" },
  ];

  const visibleNavLinks = allNavLinks.filter((item) => {
    if (item.minRole === "STAFF") return true;
    if (item.minRole === "MANAGER") return isManagerOrAbove;
    if (item.minRole === "ADMIN") return isAdminOnly;
    if (item.minRole === "SUPER_ADMIN") return isSuperAdmin;
    return false;
  });

  const pathParts = pathname.split("/").filter(Boolean);
  const breadcrumbItems = pathParts.map((part, index) => {
    const url = "/" + pathParts.slice(0, index + 1).join("/");
    const label = part === "admin" ? "Console" : part.replace(/-/g, " ").toUpperCase();
    return { label, url, isLast: index === pathParts.length - 1 };
  });

  if (
    (pathname.startsWith("/admin/settings") && !isSuperAdmin) ||
    (pathname.startsWith("/admin/feedback") && !isAdminOnly)
  ) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-center bg-[#070707] text-white">
        <div className="max-w-md p-8 border border-red-500/40 bg-red-950/20 rounded-lg text-red-400 font-mono shadow-2xl">
          <ShieldAlert className="w-12 h-12 mx-auto mb-4 text-red-500 animate-pulse" />
          <h2 className="text-lg font-bold uppercase tracking-wider mb-2 text-white">403 Forbidden</h2>
          <p className="text-xs text-zinc-400 mb-6 leading-relaxed">
            {pathname.startsWith("/admin/feedback")
              ? "Access to Customer Feedback moderation is strictly restricted to ADMIN and SUPER_ADMIN accounts."
              : "Access to Store Settings is strictly restricted to SUPER_ADMIN role."}
          </p>
          <a
            href="/admin/dashboard"
            className="inline-block px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white text-xs font-mono uppercase tracking-wider rounded transition-colors"
          >
            Return to Admin Overview
          </a>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`min-h-screen flex flex-col md:flex-row transition-colors duration-200 ${
        isLight ? "bg-[#F4F5F7] text-slate-900" : "bg-[#080808] text-white"
      }`}
    >
      {/* Mobile Top Header */}
      <div
        className={`md:hidden flex items-center justify-between p-4 border-b ${
          isLight ? "bg-white border-slate-200 text-slate-900" : "bg-[#101010] border-[#222] text-white"
        }`}
      >
        <div className="flex items-center gap-2.5">
          <div className="relative w-7 h-7 rounded-full overflow-hidden border border-neutral-700 flex-shrink-0">
            <Image src="/images/logo-transparent.png" alt="District19 Logo" fill className="object-contain" sizes="30px" />
          </div>
          <span className="font-black tracking-tight uppercase text-sm">DISTRICT19 ADMIN</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={toggleTheme}
            className={`p-2 rounded border transition-colors ${
              isLight
                ? "bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200"
                : "bg-[#181818] border-[#333] text-amber-400 hover:bg-[#222]"
            }`}
            title={isLight ? "Switch to Dark Mode" : "Switch to Light Mode"}
            aria-label="Toggle Theme"
          >
            {isLight ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>

          <button
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            aria-label="Toggle admin sidebar"
            className={`p-2 ${isLight ? "text-slate-600 hover:text-slate-900" : "text-neutral-400 hover:text-white"}`}
          >
            {isSidebarOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Admin Sidebar */}
      <aside
        className={`fixed md:sticky top-0 left-0 z-40 h-screen w-64 shrink-0 border-r p-5 flex flex-col justify-between transition-all duration-300 ${
          isLight ? "bg-white border-slate-200 shadow-sm" : "bg-[#0B0B0B] border-[#1F1F1F]"
        } ${isSidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"}`}
      >
        <div className="space-y-5 overflow-y-auto pr-1">
          <div className={`space-y-3 pb-4 border-b ${isLight ? "border-slate-200" : "border-[#1F1F1F]"}`}>
            <Link href="/admin/dashboard" className="flex items-center gap-3 group">
              <div className="relative w-9 h-9 rounded-full overflow-hidden border border-neutral-700 group-hover:border-white transition-colors flex-shrink-0">
                <Image src="/images/logo-transparent.png" alt="District19 Logo" fill className="object-contain" sizes="40px" />
              </div>
              <div className="flex flex-col">
                <span
                  className={`text-lg font-black uppercase tracking-tighter leading-none ${
                    isLight ? "text-slate-900" : "text-white"
                  }`}
                >
                  DISTRICT<span className="text-amber-500">19</span>
                </span>
                <span className={`text-[8px] font-mono tracking-widest uppercase ${isLight ? "text-slate-500" : "text-neutral-400"}`}>
                  CONTROL PANEL
                </span>
              </div>
            </Link>

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="px-2 py-0.5 bg-amber-500/10 border border-amber-500/30 text-amber-500 text-[10px] font-mono font-bold uppercase flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" />
                {user.role}
              </span>

              <button
                onClick={toggleTheme}
                className={`flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-mono font-bold uppercase rounded transition-all ${
                  isLight
                    ? "bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700"
                    : "bg-[#181818] hover:bg-[#222] border border-[#2a2a2a] text-amber-400"
                }`}
                title={isLight ? "Switch to Dark Mode" : "Switch to Light Mode"}
              >
                {isLight ? (
                  <>
                    <Moon className="w-3 h-3 text-slate-700" />
                    <span>Dark</span>
                  </>
                ) : (
                  <>
                    <Sun className="w-3 h-3 text-amber-400" />
                    <span>Light</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <nav className="space-y-1">
            {visibleNavLinks.map((item) => {
              const isActive = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  onClick={() => setIsSidebarOpen(false)}
                  className={`flex items-center gap-3 px-3.5 py-2 text-xs font-bold uppercase tracking-wider rounded-sm transition-colors ${
                    isActive
                      ? isLight
                        ? "bg-slate-900 text-white font-extrabold shadow-sm"
                        : "bg-white text-black font-extrabold"
                      : isLight
                        ? "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                        : "text-neutral-400 hover:text-white hover:bg-[#141414]"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.name}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className={`pt-4 border-t space-y-2 ${isLight ? "border-slate-200" : "border-[#1F1F1F]"}`}>
          <div className="px-3.5 py-1">
            <span className="text-[10px] font-mono text-neutral-500 block truncate">
              Signed in as:
            </span>
            <span className="text-xs font-mono font-bold text-neutral-300 block truncate">
              {user.email}
            </span>
          </div>

          <Link
            href="/"
            target="_blank"
            className={`flex items-center justify-between px-3.5 py-2 text-xs font-mono font-bold uppercase transition-colors rounded-sm border ${
              isLight
                ? "bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700 hover:text-slate-900"
                : "bg-[#141414] hover:bg-[#1c1c1c] border-[#262626] text-neutral-300 hover:text-white"
            }`}
          >
            <span>View Storefront</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>

          <button
            onClick={() => logout("/admin/login")}
            className="flex items-center gap-2 w-full px-3.5 py-2 text-xs font-mono uppercase text-red-500 hover:text-red-400 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <main className="flex-1 min-w-0 w-full p-4 sm:p-6 lg:p-8 xl:p-10">
        <div className="flex items-center justify-between pb-6 mb-6 border-b border-neutral-800">
          <nav className="flex items-center gap-1.5 text-xs font-mono text-neutral-400">
            {breadcrumbItems.map((item, index) => (
              <React.Fragment key={item.url}>
                {index > 0 && <ChevronRight className="w-3 h-3 text-neutral-600" />}
                {item.isLast ? (
                  <span className="text-white font-bold">{item.label}</span>
                ) : (
                  <Link href={item.url} className="hover:text-amber-400 transition-colors">
                    {item.label}
                  </Link>
                )}
              </React.Fragment>
            ))}
          </nav>

          <div className="hidden sm:flex items-center gap-2 text-[11px] font-mono text-neutral-500">
            <span>Session: 8h Inactivity Window (Live DB Checked)</span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block animate-pulse" />
          </div>
        </div>

        {children}
      </main>
    </div>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  return (
    <AdminThemeProvider>
      <AdminShellInner>{children}</AdminShellInner>
    </AdminThemeProvider>
  );
}
