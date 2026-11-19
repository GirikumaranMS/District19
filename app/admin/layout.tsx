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
} from "lucide-react";
import { useAuth } from "@/lib/store/auth-context";
import { AdminThemeProvider, useAdminTheme } from "@/lib/store/admin-theme-context";

function AdminLayoutInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading, logout, isAdmin } = useAuth();
  const { theme, toggleTheme, isLight } = useAdminTheme();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const isLoginPage = pathname === "/admin/login";

  useEffect(() => {
    if (!isLoginPage && !isLoading && (!user || !isAdmin)) {
      router.push("/admin/login");
    }
  }, [user, isLoading, isAdmin, router, isLoginPage]);

  // Allow admin login page without layout wrapper
  if (isLoginPage) {
    return <>{children}</>;
  }

  if (isLoading) {
    return (
      <div className={`min-h-screen flex items-center justify-center text-xs font-mono tracking-widest ${isLight ? "bg-[#F4F5F7] text-amber-600" : "bg-[#070707] text-amber-400"}`}>
        VERIFYING DISTRICT ADMIN PRIVILEGES...
      </div>
    );
  }

  if (!user || !isAdmin) return null;

  const navLinks = [
    { name: "Overview", href: "/admin", icon: LayoutDashboard },
    { name: "Products", href: "/admin/products", icon: Package },
    { name: "Inventory", href: "/admin/inventory", icon: Boxes },
    { name: "Orders", href: "/admin/orders", icon: ShoppingCart },
    { name: "Customers", href: "/admin/customers", icon: Users },
    { name: "Coupons", href: "/admin/coupons", icon: TicketPercent },
    { name: "Homepage CMS", href: "/admin/cms", icon: Sliders },
    { name: "Analytics", href: "/admin/analytics", icon: BarChart3 },
    { name: "Media Library", href: "/admin/media", icon: ImageIcon },
    { name: "Store Settings", href: "/admin/settings", icon: Settings },
  ];

  return (
    <div className={`min-h-screen flex flex-col md:flex-row transition-colors duration-200 ${isLight ? "bg-[#F4F5F7] text-slate-900" : "bg-[#080808] text-white"}`}>
      {/* Mobile Top Header */}
      <div className={`md:hidden flex items-center justify-between p-4 border-b ${isLight ? "bg-white border-slate-200 text-slate-900" : "bg-[#101010] border-[#222] text-white"}`}>
        <div className="flex items-center gap-2.5">
          <div className="relative w-7 h-7 rounded-full overflow-hidden border border-neutral-700 flex-shrink-0">
            <Image src="/images/logo-transparent.png" alt="District19 Logo" fill className="object-contain" sizes="30px" />
          </div>
          <span className="font-black tracking-tight uppercase text-sm">
            DISTRICT19 ADMIN
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Mobile Theme Toggle */}
          <button
            onClick={toggleTheme}
            className={`p-2 rounded border transition-colors ${isLight ? "bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200" : "bg-[#181818] border-[#333] text-amber-400 hover:bg-[#222]"}`}
            title={isLight ? "Switch to Dark Mode" : "Switch to Light Mode"}
            aria-label="Toggle Theme"
          >
            {isLight ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>

          <button
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className={`p-2 ${isLight ? "text-slate-600 hover:text-slate-900" : "text-neutral-400 hover:text-white"}`}
          >
            {isSidebarOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Admin Sidebar */}
      <aside
        className={`fixed md:sticky top-0 left-0 z-40 h-screen w-64 border-r p-5 flex flex-col justify-between transition-all duration-300 ${
          isLight ? "bg-white border-slate-200 shadow-sm" : "bg-[#0B0B0B] border-[#1F1F1F]"
        } ${isSidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"}`}
      >
        <div className="space-y-5">
          {/* Logo & Role Badge */}
          <div className={`space-y-3 pb-4 border-b ${isLight ? "border-slate-200" : "border-[#1F1F1F]"}`}>
            <Link href="/admin" className="flex items-center gap-3 group">
              <div className="relative w-9 h-9 rounded-full overflow-hidden border border-neutral-700 group-hover:border-white transition-colors flex-shrink-0">
                <Image src="/images/logo-transparent.png" alt="District19 Logo" fill className="object-contain" sizes="40px" />
              </div>
              <div className="flex flex-col">
                <span className={`text-lg font-black uppercase tracking-tighter leading-none ${isLight ? "text-slate-900" : "text-white"}`}>
                  DISTRICT<span className="text-amber-500">19</span>
                </span>
                <span className={`text-[8px] font-mono tracking-widest uppercase ${isLight ? "text-slate-500" : "text-neutral-400"}`}>
                  CONTROL PANEL
                </span>
              </div>
            </Link>

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="px-2 py-0.5 bg-amber-500/10 border border-amber-500/30 text-amber-500 text-[10px] font-mono font-bold uppercase">
                {user.role} ACCESS
              </span>

              {/* Theme Switcher Toggle Pill */}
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

          {/* Navigation Links */}
          <nav className="space-y-1">
            {navLinks.map((item) => {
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

        {/* Bottom Actions: View Storefront & Logout */}
        <div className={`pt-4 border-t space-y-2 ${isLight ? "border-slate-200" : "border-[#1F1F1F]"}`}>
          <Link
            href={process.env.NEXT_PUBLIC_APP_URL || "/"}
            target="_blank"
            className={`flex items-center justify-between px-3.5 py-2.5 text-xs font-mono font-bold uppercase transition-colors rounded-sm border ${
              isLight
                ? "bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700 hover:text-slate-900"
                : "bg-[#141414] hover:bg-[#1c1c1c] border-[#262626] text-neutral-300 hover:text-white"
            }`}
          >
            <span className="flex items-center gap-2">
              <span>View Storefront</span>
            </span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>

          <button
            onClick={() => logout()}
            className="flex items-center gap-2 w-full px-3.5 py-2 text-xs font-mono uppercase text-red-500 hover:text-red-400 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Admin Content Body */}
      <main className="flex-1 min-w-0 p-4 sm:p-8 lg:p-10 max-w-7xl">
        {children}
      </main>
    </div>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdminThemeProvider>
      <AdminLayoutInner>{children}</AdminLayoutInner>
    </AdminThemeProvider>
  );
}

