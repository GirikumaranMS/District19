"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  PlusSquare,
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
  ShieldAlert,
  MessageSquare,
  Truck,
  CalendarClock,
  Search,
} from "lucide-react";
import { useAuth } from "@/lib/store/auth-context";
import { AdminThemeProvider, useAdminTheme } from "@/lib/store/admin-theme-context";

interface NavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  minRole: "STAFF" | "MANAGER" | "ADMIN" | "SUPER_ADMIN";
}

interface NavGroup {
  label?: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    items: [
      { name: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard, minRole: "STAFF" },
    ],
  },
  {
    label: "Catalog",
    items: [
      { name: "Products", href: "/admin/products", icon: Package, minRole: "STAFF" },
      { name: "Add product", href: "/admin/products/new", icon: PlusSquare, minRole: "MANAGER" },
      { name: "Inventory", href: "/admin/inventory", icon: Boxes, minRole: "STAFF" },
      { name: "Media library", href: "/admin/media", icon: ImageIcon, minRole: "MANAGER" },
    ],
  },
  {
    label: "Sales",
    items: [
      { name: "Orders", href: "/admin/orders", icon: ShoppingCart, minRole: "STAFF" },
      { name: "Shipping", href: "/admin/shipping", icon: Truck, minRole: "MANAGER" },
      { name: "Coupons", href: "/admin/coupons", icon: TicketPercent, minRole: "MANAGER" },
      { name: "Analytics", href: "/admin/analytics", icon: BarChart3, minRole: "MANAGER" },
    ],
  },
  {
    label: "CRM",
    items: [
      { name: "Customers", href: "/admin/customers", icon: Users, minRole: "MANAGER" },
      { name: "Follow-ups", href: "/admin/crm/follow-ups", icon: CalendarClock, minRole: "MANAGER" },
      { name: "Feedback", href: "/admin/feedback", icon: MessageSquare, minRole: "ADMIN" },
    ],
  },
  {
    label: "Store",
    items: [
      { name: "Homepage", href: "/admin/cms", icon: Sliders, minRole: "MANAGER" },
      { name: "Settings", href: "/admin/settings", icon: Settings, minRole: "SUPER_ADMIN" },
    ],
  },
];

function formatRoleLabel(role: string): string {
  switch (role) {
    case "SUPER_ADMIN":
      return "Super admin";
    case "ADMIN":
      return "Admin";
    case "MANAGER":
      return "Manager";
    case "STAFF":
      return "Staff";
    default:
      return role;
  }
}

function AdminShellInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading, logout, isAdmin } = useAuth();
  const { toggleTheme, isLight } = useAdminTheme();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState("");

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
      <div className="min-h-screen flex items-center justify-center text-sm font-medium text-[var(--admin-text-muted)]">
        Verifying District19 admin privileges...
      </div>
    );
  }

  if (!user || !isAdmin) return null;

  const isSuperAdmin = user.role === "SUPER_ADMIN";
  const isAdminOnly = ["SUPER_ADMIN", "ADMIN"].includes(user.role);
  const isManagerOrAbove = ["SUPER_ADMIN", "ADMIN", "MANAGER"].includes(user.role);

  const canAccess = (minRole: NavItem["minRole"]) => {
    if (minRole === "STAFF") return true;
    if (minRole === "MANAGER") return isManagerOrAbove;
    if (minRole === "ADMIN") return isAdminOnly;
    if (minRole === "SUPER_ADMIN") return isSuperAdmin;
    return false;
  };

  if (
    (pathname.startsWith("/admin/settings") && !isSuperAdmin) ||
    (pathname.startsWith("/admin/feedback") && !isAdminOnly)
  ) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-center bg-[var(--admin-bg)] text-[var(--admin-text)]">
        <div className="max-w-md p-8 border border-red-500/40 bg-[var(--admin-surface)] rounded-xl shadow-xl space-y-4">
          <ShieldAlert className="w-10 h-10 mx-auto text-red-500" />
          <h2 className="text-lg font-semibold text-[var(--admin-text)]">Access denied</h2>
          <p className="text-sm text-[var(--admin-text-muted)] leading-relaxed">
            {pathname.startsWith("/admin/feedback")
              ? "Customer feedback moderation requires Admin or Super admin privileges."
              : "Store settings are restricted to Super admin accounts."}
          </p>
          <Link
            href="/admin/dashboard"
            className="inline-block px-4 py-2 bg-[var(--admin-accent)] hover:bg-[var(--admin-accent-hover)] text-[var(--admin-accent-fg)] text-sm font-semibold rounded-lg transition-colors"
          >
            Return to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = globalQuery.trim();
    if (!q) return;
    if (q.startsWith("#") || /^d19-/i.test(q)) {
      router.push(`/admin/orders?search=${encodeURIComponent(q.replace(/^#/, ""))}`);
    } else if (q.includes("@") || /^\+?\d{7,}$/.test(q.replace(/\s+/g, ""))) {
      router.push(`/admin/customers?search=${encodeURIComponent(q)}`);
    } else {
      router.push(`/admin/products?search=${encodeURIComponent(q)}`);
    }
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[var(--admin-bg)] text-[var(--admin-text)]">
      {/* Mobile Sidebar Backdrop */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 md:hidden"
          onClick={() => setIsSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`fixed md:sticky top-0 left-0 z-40 h-screen w-60 shrink-0 bg-[var(--admin-sidebar)] border-r border-[var(--admin-border)] flex flex-col justify-between transition-transform duration-200 ${
          isSidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
      >
        <div className="flex flex-col min-h-0 flex-1">
          {/* Brand Header */}
          <div className="h-16 px-5 border-b border-[var(--admin-border)] flex items-center justify-between shrink-0">
            <Link
              href="/admin/dashboard"
              className="text-lg font-black tracking-tight text-[var(--admin-text)]"
            >
              DISTRICT19
            </Link>
            <button
              type="button"
              onClick={() => setIsSidebarOpen(false)}
              aria-label="Close sidebar"
              className="md:hidden p-1.5 rounded-lg text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-2)]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Grouped Navigation */}
          <nav
            aria-label="Admin navigation"
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain admin-nav-scroll px-3 py-2.5 space-y-3 scroll-py-2"
          >
            {NAV_GROUPS.map((group, idx) => {
              const items = group.items.filter((i) => canAccess(i.minRole));
              if (items.length === 0) return null;
              return (
                <div key={group.label || `group-${idx}`} className="space-y-0.5">
                  {group.label && (
                    <div className="px-3 pb-1 text-[11px] font-medium text-[var(--admin-text-subtle)]">
                      {group.label}
                    </div>
                  )}
                  {items.map((item) => {
                    const isActive =
                      pathname === item.href ||
                      (item.href !== "/admin/products" &&
                        item.href !== "/admin/dashboard" &&
                        pathname.startsWith(`${item.href}/`));
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setIsSidebarOpen(false)}
                        className={`flex items-center gap-2.5 min-h-[36px] shrink-0 px-3 py-1.5 rounded-[8px] text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--admin-accent)] ${
                          isActive
                            ? "bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)] font-medium"
                            : "text-[var(--admin-text-muted)] hover:text-[var(--admin-text)] hover:bg-[var(--admin-surface-2)] font-normal"
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{item.name}</span>
                      </Link>
                    );
                  })}
                </div>
              );
            })}
          </nav>
        </div>

        {/* Footer Controls */}
        <div className="p-3 border-t border-[var(--admin-border)] space-y-1.5 shrink-0 bg-[var(--admin-sidebar)]">
          <div className="px-3 py-1">
            <div className="text-[11px] text-[var(--admin-text-subtle)] truncate">
              {user.email}
            </div>
          </div>
          <Link
            href="/"
            target="_blank"
            className="flex items-center justify-between min-h-[40px] px-3 py-2 rounded-[8px] text-xs font-medium text-[var(--admin-text-muted)] hover:text-[var(--admin-text)] hover:bg-[var(--admin-surface-2)] transition-colors"
          >
            <span>View storefront</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
          <button
            type="button"
            onClick={() => logout("/admin/login")}
            className="flex items-center gap-2 w-full min-h-[40px] px-3 py-2 rounded-[8px] text-xs font-medium text-red-500 hover:bg-red-500/10 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Utility Bar */}
        <header className="sticky top-0 z-20 h-16 px-4 sm:px-6 lg:px-8 bg-[var(--admin-sidebar)] border-b border-[var(--admin-border)] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              aria-label="Open admin menu"
              className="md:hidden h-11 w-11 inline-flex items-center justify-center rounded-[8px] text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-2)]"
            >
              <Menu className="w-5 h-5" />
            </button>

            <form onSubmit={handleGlobalSearch} className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[var(--admin-text-subtle)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
                placeholder="Search products, orders, customers"
                aria-label="Search products, orders, customers"
                className="w-full h-11 pl-10 pr-3.5 rounded-[8px] border border-[var(--admin-border)] bg-[var(--admin-surface-2)] text-sm text-[var(--admin-text)] placeholder:text-[var(--admin-text-subtle)] focus:outline-none focus:ring-2 focus:ring-[var(--admin-accent)]"
              />
            </form>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isLight ? "Switch to dark mode" : "Switch to light mode"}
              title={isLight ? "Switch to dark mode" : "Switch to light mode"}
              className="h-11 px-3.5 rounded-[8px] border border-[var(--admin-border)] bg-[var(--admin-surface-2)] hover:bg-[var(--admin-border)] text-xs font-medium text-[var(--admin-text)] inline-flex items-center gap-1.5 transition-colors"
            >
              {isLight ? (
                <>
                  <Moon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              ) : (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden sm:inline">Light</span>
                </>
              )}
            </button>

            <span className="px-2.5 py-1.5 rounded-[8px] text-xs font-medium bg-[var(--admin-surface-2)] border border-[var(--admin-border)] text-[var(--admin-text-muted)]">
              {formatRoleLabel(user.role)}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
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
