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
  ShieldCheck,
  ExternalLink,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { useAuth } from "@/lib/store/auth-context";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading, logout, isAdmin } = useAuth();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  useEffect(() => {
    if (!isLoading && (!user || !isAdmin)) {
      router.push("/login?redirect=/admin");
    }
  }, [user, isLoading, isAdmin, router]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#070707] flex items-center justify-center text-xs font-mono tracking-widest text-amber-400">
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
    <div className="min-h-screen bg-[#080808] text-white flex flex-col md:flex-row">
      {/* Mobile Top Header */}
      <div className="md:hidden flex items-center justify-between p-4 bg-[#101010] border-b border-[#222]">
        <div className="flex items-center gap-2.5">
          <div className="relative w-7 h-7 rounded-full overflow-hidden border border-neutral-700 flex-shrink-0">
            <Image src="/images/logo.png" alt="District19 Logo" fill className="object-cover" sizes="30px" />
          </div>
          <span className="font-black tracking-tight text-white uppercase text-sm">
            DISTRICT19 ADMIN
          </span>
        </div>
        <button
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          className="p-2 text-neutral-400 hover:text-white"
        >
          {isSidebarOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Admin Sidebar */}
      <aside
        className={`fixed md:sticky top-0 left-0 z-40 h-screen w-64 bg-[#0B0B0B] border-r border-[#1F1F1F] p-5 flex flex-col justify-between transition-transform duration-300 ${
          isSidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
      >
        <div className="space-y-6">
          {/* Logo & Role Badge */}
          <div className="space-y-3 pb-4 border-b border-[#1F1F1F]">
            <Link href="/admin" className="flex items-center gap-3 group">
              <div className="relative w-9 h-9 rounded-full overflow-hidden border border-neutral-700 group-hover:border-white transition-colors flex-shrink-0">
                <Image src="/images/logo.png" alt="District19 Logo" fill className="object-cover" sizes="40px" />
              </div>
              <div className="flex flex-col">
                <span className="text-lg font-black uppercase tracking-tighter text-white leading-none">
                  DISTRICT<span className="text-neutral-400">19</span>
                </span>
                <span className="text-[8px] font-mono tracking-widest text-neutral-400 uppercase">
                  CONTROL PANEL
                </span>
              </div>
            </Link>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 bg-amber-500/10 border border-amber-500/30 text-amber-400 text-[10px] font-mono font-bold uppercase">
                {user.role} ACCESS
              </span>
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
                  className={`flex items-center gap-3 px-3.5 py-2.5 text-xs font-bold uppercase tracking-wider transition-colors ${
                    isActive
                      ? "bg-white text-black font-extrabold"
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
        <div className="pt-4 border-t border-[#1F1F1F] space-y-2">
          <Link
            href="/"
            target="_blank"
            className="flex items-center justify-between px-3.5 py-2.5 text-xs font-mono font-bold uppercase text-neutral-300 hover:text-white bg-[#141414] border border-[#262626] transition-colors"
          >
            <span className="flex items-center gap-2">
              <span>View Storefront</span>
            </span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>

          <button
            onClick={() => logout()}
            className="flex items-center gap-2 w-full px-3.5 py-2 text-xs font-mono uppercase text-red-400 hover:text-red-300 transition-colors"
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
