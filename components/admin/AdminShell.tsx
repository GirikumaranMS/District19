"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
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
  Bell,
  ChevronDown,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/lib/store/auth-context";
import { AdminThemeProvider, useAdminTheme } from "@/lib/store/admin-theme-context";

interface NavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  minRole: "STAFF" | "MANAGER" | "ADMIN" | "SUPER_ADMIN";
  groupLabel?: string;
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
      { name: "Products", href: "/admin/products", icon: Package, minRole: "STAFF", groupLabel: "Catalog" },
      { name: "Add product", href: "/admin/products/new", icon: PlusSquare, minRole: "MANAGER", groupLabel: "Catalog" },
      { name: "Inventory", href: "/admin/inventory", icon: Boxes, minRole: "STAFF", groupLabel: "Catalog" },
      { name: "Media library", href: "/admin/media", icon: ImageIcon, minRole: "MANAGER", groupLabel: "Catalog" },
    ],
  },
  {
    label: "Sales",
    items: [
      { name: "Orders", href: "/admin/orders", icon: ShoppingCart, minRole: "STAFF", groupLabel: "Sales" },
      { name: "Shipping", href: "/admin/shipping", icon: Truck, minRole: "MANAGER", groupLabel: "Sales" },
      { name: "Coupons", href: "/admin/coupons", icon: TicketPercent, minRole: "MANAGER", groupLabel: "Sales" },
      { name: "Analytics", href: "/admin/analytics", icon: BarChart3, minRole: "MANAGER", groupLabel: "Sales" },
    ],
  },
  {
    label: "CRM",
    items: [
      { name: "Customers", href: "/admin/customers", icon: Users, minRole: "MANAGER", groupLabel: "CRM" },
      { name: "Follow-ups", href: "/admin/crm/follow-ups", icon: CalendarClock, minRole: "MANAGER", groupLabel: "CRM" },
      { name: "Feedback", href: "/admin/feedback", icon: MessageSquare, minRole: "ADMIN", groupLabel: "CRM" },
    ],
  },
  {
    label: "Store",
    items: [
      { name: "Homepage", href: "/admin/cms", icon: Sliders, minRole: "MANAGER", groupLabel: "Store" },
      { name: "Settings", href: "/admin/settings", icon: Settings, minRole: "SUPER_ADMIN", groupLabel: "Store" },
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

function getBreadcrumbs(pathname: string): Array<{ label: string; href?: string }> {
  const crumbs: Array<{ label: string; href?: string }> = [
    { label: "Home", href: "/admin/dashboard" },
  ];
  for (const group of NAV_GROUPS) {
    for (const item of group.items) {
      const exact = pathname === item.href;
      const nested =
        item.href !== "/admin/products" &&
        item.href !== "/admin/dashboard" &&
        pathname.startsWith(`${item.href}/`);
      if (exact || nested) {
        if (group.label) crumbs.push({ label: group.label });
        crumbs.push({ label: item.name, href: exact ? undefined : item.href });
        if (nested && pathname.startsWith("/admin/customers/")) {
          crumbs.push({ label: "Customer profile" });
        }
        return crumbs;
      }
    }
  }
  return crumbs;
}

const SIDEBAR_COLLAPSE_KEY = "district19-admin-sidebar-collapsed";

function AdminShellInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading, logout, isAdmin } = useAuth();
  const { toggleTheme, isLight } = useAdminTheme();

  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [globalQuery, setGlobalQuery] = useState("");
  const [menuQuery, setMenuQuery] = useState("");
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [attentionCounts, setAttentionCounts] = useState({
    orders: 0,
    followUps: 0,
    feedback: 0,
  });

  const globalSearchRef = useRef<HTMLInputElement>(null);
  const menuSearchRef = useRef<HTMLInputElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  const isLoginPage = pathname === "/admin/login";

  useEffect(() => {
    try {
      if (localStorage.getItem(SIDEBAR_COLLAPSE_KEY) === "1") {
        setIsSidebarCollapsed(true);
      }
    } catch {
      // ignore storage failure
    }
  }, []);

  useEffect(() => {
    if (!isLoginPage && !isLoading && (!user || !isAdmin)) {
      router.push("/admin/login");
    }
  }, [user, isLoading, isAdmin, router, isLoginPage]);

  // Global keyboard shortcuts: Ctrl+K focuses top search, "/" focuses menu search
  useEffect(() => {
    if (isLoginPage) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        globalSearchRef.current?.focus();
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      const editable = (e.target as HTMLElement | null)?.isContentEditable;
      if (
        e.key === "/" &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        tag !== "INPUT" &&
        tag !== "TEXTAREA" &&
        tag !== "SELECT" &&
        !editable
      ) {
        e.preventDefault();
        setIsSidebarCollapsed(false);
        setTimeout(() => menuSearchRef.current?.focus(), 20);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isLoginPage]);

  // Close popovers on outside click
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setIsNotifOpen(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  // Fetch notification badge counts lightly
  useEffect(() => {
    if (isLoginPage || !user || !isAdmin) return;
    fetch("/api/admin/analytics?range=30d")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data?.metrics) return;
        setAttentionCounts({
          orders: Number(data.metrics.pendingDispatchCount ?? 0),
          followUps: Number(data.metrics.dueFollowUpsCount ?? 0),
          feedback: Number(data.metrics.pendingFeedbackCount ?? 0),
        });
      })
      .catch(() => {});
  }, [isLoginPage, user, isAdmin, pathname]);

  const breadcrumbs = useMemo(() => getBreadcrumbs(pathname), [pathname]);

  if (isLoginPage) {
    return <>{children}</>;
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--admin-bg)] text-sm font-medium text-[var(--admin-text-muted)]">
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
        <div className="max-w-md p-8 border border-red-500/40 bg-[var(--admin-surface)] rounded-[12px] shadow-xl space-y-4">
          <ShieldAlert className="w-10 h-10 mx-auto text-red-500" />
          <h2 className="text-lg font-semibold text-[var(--admin-text)]">Access denied</h2>
          <p className="text-sm text-[var(--admin-text-muted)] leading-relaxed">
            {pathname.startsWith("/admin/feedback")
              ? "Customer feedback moderation requires Admin or Super admin privileges."
              : "Store settings are restricted to Super admin accounts."}
          </p>
          <Link
            href="/admin/dashboard"
            className="inline-flex items-center justify-center h-11 px-5 bg-[var(--admin-accent)] hover:bg-[var(--admin-accent-hover)] text-[var(--admin-accent-fg)] text-sm font-semibold rounded-[8px] transition-colors"
          >
            Return to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const toggleDesktopCollapse = () => {
    const next = !isSidebarCollapsed;
    setIsSidebarCollapsed(next);
    try {
      localStorage.setItem(SIDEBAR_COLLAPSE_KEY, next ? "1" : "0");
    } catch {
      // ignore storage failure
    }
  };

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

  const totalAttentionCount =
    attentionCounts.orders + attentionCounts.followUps + attentionCounts.feedback;
  const userInitial = (user.name || user.email || "A").trim().charAt(0).toUpperCase();
  const normalizedMenuQ = menuQuery.trim().toLowerCase();

  return (
    <div className="min-h-screen flex flex-col bg-[var(--admin-bg)] text-[var(--admin-text)]">
      {/* FULL-WIDTH TOP HEADER BAR */}
      <header className="sticky top-0 z-30 h-16 w-full bg-[var(--admin-sidebar)] border-b border-[var(--admin-border)] px-3 sm:px-5 flex items-center justify-between gap-3">
        {/* Left: Sidebar Toggle + Brand */}
        <div className="flex items-center gap-2.5 shrink-0">
          {/* Mobile menu button */}
          <button
            type="button"
            onClick={() => setIsMobileSidebarOpen((v) => !v)}
            aria-label={isMobileSidebarOpen ? "Close menu" : "Open menu"}
            className="md:hidden h-11 w-11 inline-flex items-center justify-center rounded-[8px] border border-[var(--admin-border)] bg-[var(--admin-surface-2)] text-[var(--admin-text-muted)] hover:text-[var(--admin-text)] transition-colors"
          >
            {isMobileSidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          {/* Desktop collapse button */}
          <button
            type="button"
            onClick={toggleDesktopCollapse}
            aria-label={isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden md:inline-flex h-11 w-11 items-center justify-center rounded-[8px] border border-[var(--admin-border)] bg-[var(--admin-surface-2)] text-[var(--admin-text-muted)] hover:text-[var(--admin-text)] transition-colors"
          >
            {isSidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>

          <Link
            href="/admin/dashboard"
            className="inline-flex items-center gap-2.5 px-1.5 focus:outline-none"
          >
            <span className="w-7 h-7 rounded-[8px] bg-[var(--admin-accent)] text-[var(--admin-accent-fg)] flex items-center justify-center font-black text-xs shrink-0">
              D19
            </span>
            <span className="text-base font-extrabold tracking-tight text-[var(--admin-text)]">
              DISTRICT19
            </span>
          </Link>
        </div>

        {/* Center-Left: Global Search with Ctrl+K hint */}
        <form onSubmit={handleGlobalSearch} className="relative flex-1 max-w-xl hidden sm:block">
          <Search className="w-4 h-4 text-[var(--admin-text-subtle)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={globalSearchRef}
            type="search"
            value={globalQuery}
            onChange={(e) => setGlobalQuery(e.target.value)}
            placeholder="Search products, orders, customers"
            aria-label="Search products, orders, customers"
            className="w-full h-11 pl-10 pr-16 rounded-[8px] border border-[var(--admin-border)] bg-[var(--admin-surface-2)] text-sm text-[var(--admin-text)] placeholder:text-[var(--admin-text-subtle)] focus:outline-none focus:ring-2 focus:ring-[var(--admin-accent)]"
          />
          <kbd className="hidden md:inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium border border-[var(--admin-border)] bg-[var(--admin-surface)] text-[var(--admin-text-subtle)] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
            Ctrl K
          </kbd>
        </form>

        {/* Right Utility Cluster */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Attention Bell Popover */}
          <div ref={notifRef} className="relative">
            <button
              type="button"
              onClick={() => setIsNotifOpen((v) => !v)}
              aria-label="Admin notifications"
              className="relative h-11 w-11 inline-flex items-center justify-center rounded-[8px] border border-[var(--admin-border)] bg-[var(--admin-surface-2)] hover:bg-[var(--admin-border)] text-[var(--admin-text)] transition-colors"
            >
              <Bell className="w-4 h-4" />
              {totalAttentionCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-[var(--admin-accent)] text-[var(--admin-accent-fg)] text-[10px] font-bold inline-flex items-center justify-center tabular-nums">
                  {totalAttentionCount > 99 ? "99+" : totalAttentionCount}
                </span>
              )}
            </button>

            {isNotifOpen && (
              <div className="absolute right-0 mt-2 w-72 rounded-[12px] bg-[var(--admin-surface)] border border-[var(--admin-border)] shadow-2xl p-4 space-y-2 z-50">
                <div className="text-xs font-semibold text-[var(--admin-text)] pb-2 border-b border-[var(--admin-border)]">
                  Needs attention
                </div>
                <Link
                  href="/admin/orders"
                  onClick={() => setIsNotifOpen(false)}
                  className="flex items-center justify-between px-3 py-2 rounded-[8px] hover:bg-[var(--admin-surface-2)] text-xs"
                >
                  <span className="text-[var(--admin-text-muted)]">Orders to ship</span>
                  <span className="font-semibold text-[var(--admin-text)] tabular-nums">
                    {attentionCounts.orders}
                  </span>
                </Link>
                <Link
                  href="/admin/crm/follow-ups"
                  onClick={() => setIsNotifOpen(false)}
                  className="flex items-center justify-between px-3 py-2 rounded-[8px] hover:bg-[var(--admin-surface-2)] text-xs"
                >
                  <span className="text-[var(--admin-text-muted)]">Follow-ups due today</span>
                  <span className="font-semibold text-[var(--admin-text)] tabular-nums">
                    {attentionCounts.followUps}
                  </span>
                </Link>
                <Link
                  href="/admin/feedback"
                  onClick={() => setIsNotifOpen(false)}
                  className="flex items-center justify-between px-3 py-2 rounded-[8px] hover:bg-[var(--admin-surface-2)] text-xs"
                >
                  <span className="text-[var(--admin-text-muted)]">Unanswered feedback</span>
                  <span className="font-semibold text-[var(--admin-text)] tabular-nums">
                    {attentionCounts.feedback}
                  </span>
                </Link>
              </div>
            )}
          </div>

          {/* Light / Dark Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isLight ? "Switch to dark mode" : "Switch to light mode"}
            title={isLight ? "Switch to dark mode" : "Switch to light mode"}
            className="h-11 px-3 rounded-[8px] border border-[var(--admin-border)] bg-[var(--admin-surface-2)] hover:bg-[var(--admin-border)] text-xs font-medium text-[var(--admin-text)] inline-flex items-center gap-1.5 transition-colors"
          >
            {isLight ? (
              <>
                <Moon className="w-4 h-4" />
                <span className="hidden lg:inline">Dark</span>
              </>
            ) : (
              <>
                <Sun className="w-4 h-4 text-[var(--admin-accent)]" />
                <span className="hidden lg:inline">Light</span>
              </>
            )}
          </button>

          {/* View Storefront pill */}
          <Link
            href="/"
            target="_blank"
            className="hidden lg:inline-flex items-center gap-1.5 h-11 px-3.5 rounded-[8px] border border-[var(--admin-border)] bg-[var(--admin-surface-2)] hover:bg-[var(--admin-border)] text-xs font-semibold text-[var(--admin-text)] transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 text-[var(--admin-accent-text)]" />
            <span>Storefront</span>
          </Link>

          {/* Profile Avatar & Dropdown */}
          <div ref={userMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setIsUserMenuOpen((v) => !v)}
              className="h-11 pl-1.5 pr-3 rounded-[8px] border border-[var(--admin-border)] bg-[var(--admin-surface-2)] hover:bg-[var(--admin-border)] inline-flex items-center gap-2 transition-colors"
            >
              <span className="w-8 h-8 rounded-full bg-[var(--admin-accent)] text-[var(--admin-accent-fg)] text-xs font-bold inline-flex items-center justify-center shrink-0">
                {userInitial}
              </span>
              <span className="hidden sm:block text-left leading-tight">
                <span className="block text-xs font-semibold text-[var(--admin-text)] max-w-[130px] truncate">
                  {user.name || "Admin"}
                </span>
                <span className="block text-[10px] text-[var(--admin-text-muted)]">
                  {formatRoleLabel(user.role)}
                </span>
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-[var(--admin-text-muted)] hidden sm:block" />
            </button>

            {isUserMenuOpen && (
              <div className="absolute right-0 mt-2 w-60 rounded-[12px] bg-[var(--admin-surface)] border border-[var(--admin-border)] shadow-2xl p-2 space-y-1 z-50">
                <div className="px-3 py-2 border-b border-[var(--admin-border)]">
                  <div className="text-xs font-semibold text-[var(--admin-text)] truncate">
                    {user.name || "Admin"}
                  </div>
                  <div className="text-[11px] text-[var(--admin-text-muted)] truncate">
                    {user.email}
                  </div>
                </div>
                <Link
                  href="/"
                  target="_blank"
                  onClick={() => setIsUserMenuOpen(false)}
                  className="flex items-center justify-between px-3 py-2 rounded-[8px] text-xs text-[var(--admin-text-muted)] hover:text-[var(--admin-text)] hover:bg-[var(--admin-surface-2)]"
                >
                  <span>View storefront</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
                {isSuperAdmin && (
                  <Link
                    href="/admin/settings"
                    onClick={() => setIsUserMenuOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 rounded-[8px] text-xs text-[var(--admin-text-muted)] hover:text-[var(--admin-text)] hover:bg-[var(--admin-surface-2)]"
                  >
                    <Settings className="w-3.5 h-3.5" />
                    <span>Settings</span>
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => logout("/admin/login")}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-[8px] text-xs font-medium text-red-500 hover:bg-red-500/10"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign out</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* BODY: COLLAPSIBLE SIDEBAR BELOW HEADER + MAIN WORKSPACE */}
      <div className="flex-1 flex min-h-0">
        {/* Mobile Drawer Backdrop */}
        {isMobileSidebarOpen && (
          <div
            className="fixed inset-0 top-16 z-20 bg-black/60 md:hidden"
            onClick={() => setIsMobileSidebarOpen(false)}
            aria-hidden="true"
          />
        )}

        {/* Sidebar */}
        <aside
          className={`fixed md:sticky top-16 left-0 z-20 h-[calc(100vh-4rem)] shrink-0 bg-[var(--admin-sidebar)] border-r border-[var(--admin-border)] flex flex-col justify-between transition-all duration-200 ${
            isSidebarCollapsed ? "md:w-[72px]" : "md:w-64"
          } w-64 ${
            isMobileSidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
          }`}
        >
          {/* Search menu input inside expanded sidebar */}
          {!isSidebarCollapsed && (
            <div className="p-3 border-b border-[var(--admin-border)] shrink-0">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[var(--admin-text-subtle)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={menuSearchRef}
                  type="search"
                  value={menuQuery}
                  onChange={(e) => setMenuQuery(e.target.value)}
                  placeholder="Search menu"
                  aria-label="Search sidebar menu"
                  className="w-full h-11 pl-9 pr-8 rounded-[8px] border border-[var(--admin-border)] bg-[var(--admin-surface-2)] text-xs text-[var(--admin-text)] placeholder:text-[var(--admin-text-subtle)] focus:outline-none focus:ring-2 focus:ring-[var(--admin-accent)]"
                />
                <kbd className="inline-flex items-center justify-center w-5 h-5 rounded text-[10px] font-medium border border-[var(--admin-border)] bg-[var(--admin-surface)] text-[var(--admin-text-subtle)] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
                  /
                </kbd>
              </div>
            </div>
          )}

          {/* Independently scrollable Navigation */}
          <nav
            aria-label="Admin navigation"
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain admin-nav-scroll px-3 py-3 space-y-4 scroll-py-2"
          >
            {NAV_GROUPS.map((group, idx) => {
              const items = group.items.filter(
                (i) =>
                  canAccess(i.minRole) &&
                  (!normalizedMenuQ ||
                    i.name.toLowerCase().includes(normalizedMenuQ) ||
                    (group.label || "").toLowerCase().includes(normalizedMenuQ))
              );
              if (items.length === 0) return null;
              return (
                <div key={group.label || `group-${idx}`} className="space-y-1">
                  {group.label && !isSidebarCollapsed && (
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
                        title={isSidebarCollapsed ? item.name : undefined}
                        onClick={() => setIsMobileSidebarOpen(false)}
                        className={`flex items-center ${
                          isSidebarCollapsed ? "justify-center px-2" : "justify-between px-3"
                        } min-h-[38px] shrink-0 py-1.5 rounded-[8px] text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--admin-accent)] ${
                          isActive
                            ? "bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)] font-medium"
                            : "text-[var(--admin-text-muted)] hover:text-[var(--admin-text)] hover:bg-[var(--admin-surface-2)] font-normal"
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon className="w-4 h-4 shrink-0" />
                          {!isSidebarCollapsed && <span className="truncate">{item.name}</span>}
                        </span>
                        {!isSidebarCollapsed && group.label && (
                          <ChevronRight className="w-3.5 h-3.5 opacity-40 shrink-0" />
                        )}
                      </Link>
                    );
                  })}
                </div>
              );
            })}
          </nav>

          {/* Pinned Sidebar Footer */}
          <div className="p-3 border-t border-[var(--admin-border)] space-y-1 shrink-0 bg-[var(--admin-sidebar)]">
            {!isSidebarCollapsed && (
              <div className="px-3 py-1 text-[11px] text-[var(--admin-text-subtle)] truncate">
                {user.email}
              </div>
            )}
            <Link
              href="/"
              target="_blank"
              title="View storefront"
              className={`flex items-center ${
                isSidebarCollapsed ? "justify-center px-2" : "justify-between px-3"
              } min-h-[38px] rounded-[8px] text-xs font-medium text-[var(--admin-text-muted)] hover:text-[var(--admin-text)] hover:bg-[var(--admin-surface-2)] transition-colors`}
            >
              {!isSidebarCollapsed && <span>View storefront</span>}
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            </Link>
            <button
              type="button"
              onClick={() => logout("/admin/login")}
              title="Sign out"
              className={`flex items-center ${
                isSidebarCollapsed ? "justify-center px-2" : "gap-2 px-3"
              } w-full min-h-[38px] rounded-[8px] text-xs font-medium text-red-500 hover:bg-red-500/10 transition-colors`}
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              {!isSidebarCollapsed && <span>Sign out</span>}
            </button>
          </div>
        </aside>

        {/* Main Workspace + Breadcrumb Bar */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Breadcrumb Strip */}
          <div className="px-4 sm:px-6 lg:px-8 pt-4 pb-1 flex items-center justify-between gap-3">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[var(--admin-text-muted)] flex-wrap">
              {breadcrumbs.map((bc, idx) => (
                <React.Fragment key={`${bc.label}-${idx}`}>
                  {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-[var(--admin-text-subtle)]" />}
                  {bc.href ? (
                    <Link
                      href={bc.href}
                      className="hover:text-[var(--admin-text)] transition-colors"
                    >
                      {bc.label}
                    </Link>
                  ) : (
                    <span className="text-[var(--admin-text)] font-medium">{bc.label}</span>
                  )}
                </React.Fragment>
              ))}
            </nav>

            {/* Mobile search trigger */}
            <form onSubmit={handleGlobalSearch} className="sm:hidden relative w-44">
              <Search className="w-3.5 h-3.5 text-[var(--admin-text-subtle)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
                placeholder="Search..."
                aria-label="Search admin"
                className="w-full h-11 pl-8 pr-2.5 rounded-[8px] border border-[var(--admin-border)] bg-[var(--admin-surface-2)] text-xs text-[var(--admin-text)] placeholder:text-[var(--admin-text-subtle)] focus:outline-none"
              />
            </form>
          </div>

          <main className="flex-1 px-4 sm:px-6 lg:px-8 py-4 max-w-[1440px] w-full mx-auto">
            {children}
          </main>
        </div>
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
