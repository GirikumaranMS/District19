"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  Heart,
  MapPin,
  User,
  LogOut,
} from "lucide-react";
import { useAuth } from "@/lib/store/auth-context";
import { getTimeGreeting } from "@/lib/utils";

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading, logout } = useAuth();

  const [greetingInfo, setGreetingInfo] = useState({
    greeting: "WELCOME BACK",
    subtext: "Track your orders, access vault drops and manage addresses.",
    icon: "✨",
  });

  useEffect(() => {
    if (!isLoading && !user) {
      router.push("/login?redirect=/account");
    }
  }, [user, isLoading, router]);

  useEffect(() => {
    if (user?.name) {
      setGreetingInfo(getTimeGreeting(user.name));
    }
  }, [user]);

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-white font-mono text-xs uppercase tracking-widest">
        AUTHENTICATING DISTRICT SESSION...
      </div>
    );
  }

  if (!user) return null;

  const navItems = [
    { name: "Overview", href: "/account", icon: LayoutDashboard },
    { name: "My Orders", href: "/account/orders", icon: Package },
    { name: "Wishlist", href: "/wishlist", icon: Heart },
    { name: "Addresses", href: "/account/addresses", icon: MapPin },
    { name: "Profile & Security", href: "/account/profile", icon: User },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header Bar */}
      <div className="border-b border-[#222222] pb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono font-bold tracking-widest uppercase text-neutral-400">
              Customer Dashboard
            </span>
            <span className="text-[11px] font-mono text-amber-400/90 flex items-center gap-1">
              <span>{greetingInfo.icon}</span>
              <span className="uppercase tracking-wider font-semibold">Live Session</span>
            </span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-black uppercase tracking-tight text-white mt-1">
            {greetingInfo.greeting}
          </h1>
          <p className="text-xs text-neutral-400 font-mono mt-1">
            {greetingInfo.subtext}
          </p>
        </div>
      </div>

      {/* Grid: Sidebar (3 cols) & Content (9 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sidebar Navigation */}
        <aside className="lg:col-span-3 bg-[#0E0E0E] border border-[#222222] p-4 space-y-1">
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.name}
                href={item.href}
                className={`flex items-center gap-3 px-4 py-3 text-xs font-bold uppercase tracking-wider transition-colors ${
                  isActive
                    ? "bg-white text-black font-extrabold"
                    : "text-neutral-400 hover:text-white hover:bg-[#161616]"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.name}</span>
              </Link>
            );
          })}

          <div className="pt-4 border-t border-[#222]">
            <button
              onClick={() => logout()}
              className="flex items-center gap-3 w-full px-4 py-3 text-xs font-bold uppercase tracking-wider text-red-400 hover:bg-red-950/30 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span>Log Out</span>
            </button>
          </div>
        </aside>

        {/* Dynamic Content Panel */}
        <main className="lg:col-span-9 bg-[#0E0E0E] border border-[#222222] p-6 sm:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
