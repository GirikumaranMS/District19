"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Bell,
  ChevronDown,
  ChevronRight,
  Cloud,
  CreditCard,
  Database,
  ExternalLink,
  GitBranch,
  Globe,
  HardDrive,
  HeartPulse,
  Lock,
  LogOut,
  Menu,
  Moon,
  PackageCheck,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  ShieldAlert,
  Sun,
  X,
} from "lucide-react";
import { AdminThemeProvider, useAdminTheme } from "@/lib/store/admin-theme-context";

export interface TechSessionUserView {
  id: string;
  name: string;
  email: string;
  role: "DEVELOPER" | "VIEWER";
  twoFactorEnabled: boolean;
  remainingRecoveryCodes: number;
  lastActiveAt: string;
  expiresAt: string;
}

interface TechNavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  groupLabel?: string;
}

interface TechNavGroup {
  label?: string;
  items: TechNavItem[];
}

const TECH_NAV_GROUPS: TechNavGroup[] = [
  {
    items: [
      { name: "Overview", href: "/tech/overview", icon: Activity },
    ],
  },
  {
    label: "Infrastructure",
    items: [
      { name: "Vercel", href: "/tech/vercel", icon: Cloud, groupLabel: "Infrastructure" },
      { name: "Domain & SSL", href: "/tech/domain", icon: Globe, groupLabel: "Infrastructure" },
      { name: "Redis", href: "/tech/redis", icon: Database, groupLabel: "Infrastructure" },
      { name: "Cloudflare R2", href: "/tech/r2", icon: HardDrive, groupLabel: "Infrastructure" },
      { name: "Cashfree", href: "/tech/cashfree", icon: CreditCard, groupLabel: "Infrastructure" },
    ],
  },
  {
    label: "Engineering",
    items: [
      { name: "Git & Releases", href: "/tech/releases", icon: GitBranch, groupLabel: "Engineering" },
      { name: "Versions & CVEs", href: "/tech/versions", icon: PackageCheck, groupLabel: "Engineering" },
      { name: "Health & Network", href: "/tech/health", icon: HeartPulse, groupLabel: "Engineering" },
    ],
  },
  {
    label: "Operations",
    items: [
      { name: "Security & Logs", href: "/tech/security", icon: Lock, groupLabel: "Operations" },
      { name: "Alerts", href: "/tech/alerts", icon: Bell, groupLabel: "Operations" },
    ],
  },
];

function getBreadcrumbs(pathname: string): Array<{ label: string; href?: string }> {
  const crumbs: Array<{ label: string; href?: string }> = [
    { label: "Tech", href: "/tech/overview" },
  ];
  for (const group of TECH_NAV_GROUPS) {
    for (const item of group.items) {
      if (pathname === item.href || pathname.startsWith(`${item.href}/`)) {
        if (group.label) crumbs.push({ label: group.label });
        crumbs.push({ label: item.name });
        return crumbs;
      }
    }
  }
  return crumbs;
}

const TECH_COLLAPSE_KEY = "district19-tech-sidebar-collapsed";

function TechShellInner({
  initialUser,
  children,
}: {
  initialUser: TechSessionUserView;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { toggleTheme, isLight } = useAdminTheme();

  const [techUser, setTechUser] = useState<TechSessionUserView>(initialUser);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [menuQuery, setMenuQuery] = useState("");
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [openIncidentsCount, setOpenIncidentsCount] = useState(0);

  const menuSearchRef = useRef<HTMLInputElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      if (localStorage.getItem(TECH_COLLAPSE_KEY) === "1") {
        setIsSidebarCollapsed(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  // Refresh session state on mount / route change to enforce 30-min idle timeout cleanly
  useEffect(() => {
    let cancelled = false;
    fetch("/api/tech/auth/me", { cache: "no-store" })
      .then(async (res) => {
        if (res.status === 401) {
          router.replace("/tech/login?reason=idle_timeout");
          return null;
        }
        return res.ok ? res.json() : null;
      })
      .then((data) => {
        if (!cancelled && data?.user) {
          setTechUser(data.user);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [pathname, router]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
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
  }, []);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  useEffect(() => {
    fetch("/api/tech/alerts?summary=1", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (typeof d?.openCount === "number") {
          setOpenIncidentsCount(d.openCount);
        }
      })
      .catch(() => {});
  }, [pathname]);

  const toggleDesktopCollapse = () => {
    const next = !isSidebarCollapsed;
    setIsSidebarCollapsed(next);
    try {
      localStorage.setItem(TECH_COLLAPSE_KEY, next ? "1" : "0");
    } catch {
      // ignore
    }
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/tech/auth/logout", {
        method: "POST",
        headers: { "x-district19-client": "admin" },
      });
    } finally {
      window.location.assign("/tech/login");
    }
  };

  const breadcrumbs = useMemo(() => getBreadcrumbs(pathname), [pathname]);
  const userInitial = (techUser.name || techUser.email || "D").trim().charAt(0).toUpperCase();
  const normalizedMenuQ = menuQuery.trim().toLowerCase();
  const isDeveloper = techUser.role === "DEVELOPER";

  return (
    <div className="min-h-screen flex flex-col bg-[var(--admin-bg)] text-[var(--admin-text)]">
      {/* FULL-WIDTH TOP HEADER */}
      <header className="sticky top-0 z-30 h-16 w-full bg-[var(--admin-sidebar)] border-b border-[var(--admin-border)] px-3 sm:px-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsMobileSidebarOpen((v) => !v)}
            aria-label={isMobileSidebarOpen ? "Close menu" : "Open menu"}
            className="md:hidden h-11 w-11 inline-flex items-center justify-center rounded-[8px] border border-[var(--admin-border)] bg-[var(--admin-surface-2)] text-[var(--admin-text-muted)] hover:text-[var(--admin-text)] transition-colors"
          >
            {isMobileSidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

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
            href="/tech/overview"
            className="inline-flex items-center gap-2.5 px-1.5 group rounded-[8px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--admin-accent)]"
          >
            <div
              style={{ backgroundColor: "#0A0A0A" }}
              className="relative w-9 h-9 rounded-full overflow-hidden border border-[var(--admin-border)] group-hover:border-[var(--admin-accent)] transition-colors shrink-0"
            >
              <Image
                src="/images/logo-transparent.png"
                alt="District19 emblem"
                fill
                priority
                unoptimized
                className="object-contain p-0.5"
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-base font-black tracking-tight uppercase leading-none text-[var(--admin-text)]">
                DISTRICT<span style={{ color: isLight ? "#D97706" : "#FBBF24" }}>19</span>
              </span>
              <span className="px-2 py-0.5 rounded-[6px] text-[10px] font-bold uppercase tracking-wider bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)] border border-[var(--admin-border)]">
                TECH
              </span>
            </div>
          </Link>
        </div>

        {/* Center Status Indicator */}
        <div className="hidden lg:flex items-center gap-2 text-xs text-[var(--admin-text-muted)]">
          <ShieldAlert className="w-3.5 h-3.5 text-[var(--admin-accent-text)]" />
          <span>Read-only infrastructure monitoring · 30m idle timeout enforced</span>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/tech/alerts"
            aria-label="Open alerts"
            className="relative h-11 w-11 inline-flex items-center justify-center rounded-[8px] border border-[var(--admin-border)] bg-[var(--admin-surface-2)] hover:bg-[var(--admin-border)] text-[var(--admin-text)] transition-colors"
          >
            <Bell className="w-4 h-4" />
            {openIncidentsCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-red-600 text-white text-[10px] font-bold inline-flex items-center justify-center tabular-nums">
                {openIncidentsCount > 99 ? "99+" : openIncidentsCount}
              </span>
            )}
          </Link>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isLight ? "Switch to dark mode" : "Switch to light mode"}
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

          <Link
            href="/"
            target="_blank"
            className="hidden lg:inline-flex items-center gap-1.5 h-11 px-3.5 rounded-[8px] border border-[var(--admin-border)] bg-[var(--admin-surface-2)] hover:bg-[var(--admin-border)] text-xs font-semibold text-[var(--admin-text)] transition-colors"
          >
            <span>Storefront</span>
            <ExternalLink className="w-3.5 h-3.5 text-[var(--admin-text-muted)]" />
          </Link>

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
                  {techUser.name}
                </span>
                <span className="block text-[10px] text-[var(--admin-text-muted)]">
                  {isDeveloper ? "Developer" : "Viewer (Read-only)"}
                </span>
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-[var(--admin-text-muted)] hidden sm:block" />
            </button>

            {isUserMenuOpen && (
              <div className="absolute right-0 mt-2 w-64 rounded-[12px] bg-[var(--admin-surface)] border border-[var(--admin-border)] shadow-2xl p-2 space-y-1 z-50">
                <div className="px-3 py-2 border-b border-[var(--admin-border)] space-y-0.5">
                  <div className="text-xs font-semibold text-[var(--admin-text)] truncate">
                    {techUser.name}
                  </div>
                  <div className="text-[11px] text-[var(--admin-text-muted)] truncate">
                    {techUser.email}
                  </div>
                  <div className="text-[10px] text-[var(--admin-text-subtle)]">
                    Role: {isDeveloper ? "Developer (Full monitoring)" : "Viewer (Read-only)"} · 2FA active ({techUser.remainingRecoveryCodes} backup codes)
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
                <button
                  type="button"
                  onClick={handleLogout}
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

      {/* BODY */}
      <div className="flex-1 flex min-h-0">
        {isMobileSidebarOpen && (
          <div
            className="fixed inset-0 top-16 z-20 bg-black/60 md:hidden"
            onClick={() => setIsMobileSidebarOpen(false)}
            aria-hidden="true"
          />
        )}

        <aside
          className={`fixed md:sticky top-16 left-0 z-20 h-[calc(100vh-4rem)] shrink-0 bg-[var(--admin-sidebar)] border-r border-[var(--admin-border)] flex flex-col transition-all duration-200 ${
            isSidebarCollapsed ? "md:w-[72px]" : "md:w-64"
          } w-64 ${
            isMobileSidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
          }`}
        >
          {!isSidebarCollapsed && (
            <div className="p-3 border-b border-[var(--admin-border)] shrink-0">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[var(--admin-text-subtle)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={menuSearchRef}
                  type="search"
                  value={menuQuery}
                  onChange={(e) => setMenuQuery(e.target.value)}
                  placeholder="Search monitors"
                  aria-label="Search monitoring sidebar"
                  className="w-full h-11 pl-9 pr-8 rounded-[8px] border border-[var(--admin-border)] bg-[var(--admin-surface-2)] text-xs text-[var(--admin-text)] placeholder:text-[var(--admin-text-subtle)] focus:outline-none focus:ring-2 focus:ring-[var(--admin-accent)]"
                />
                <kbd className="inline-flex items-center justify-center w-5 h-5 rounded text-[10px] font-medium border border-[var(--admin-border)] bg-[var(--admin-surface)] text-[var(--admin-text-subtle)] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
                  /
                </kbd>
              </div>
            </div>
          )}

          <nav
            aria-label="Developer monitoring navigation"
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain admin-nav-scroll px-3 py-3 space-y-4 scroll-py-2"
          >
            {TECH_NAV_GROUPS.map((group, idx) => {
              const items = group.items.filter(
                (i) =>
                  !normalizedMenuQ ||
                  i.name.toLowerCase().includes(normalizedMenuQ) ||
                  (group.label || "").toLowerCase().includes(normalizedMenuQ)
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
                      pathname === item.href || pathname.startsWith(`${item.href}/`);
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
        </aside>

        <div className="flex-1 min-w-0 flex flex-col">
          <div className="px-4 sm:px-6 lg:px-8 pt-4 pb-1 flex items-center justify-between gap-3">
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1.5 text-xs text-[var(--admin-text-muted)] flex-wrap"
            >
              {breadcrumbs.map((bc, idx) => (
                <React.Fragment key={`${bc.label}-${idx}`}>
                  {idx > 0 && (
                    <ChevronRight className="w-3.5 h-3.5 text-[var(--admin-text-subtle)]" />
                  )}
                  {bc.href ? (
                    <Link href={bc.href} className="hover:text-[var(--admin-text)] transition-colors">
                      {bc.label}
                    </Link>
                  ) : (
                    <span className="text-[var(--admin-text)] font-medium">{bc.label}</span>
                  )}
                </React.Fragment>
              ))}
            </nav>

            <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-[6px] border border-[var(--admin-border)] bg-[var(--admin-surface)] text-[var(--admin-text-muted)]">
              {isDeveloper ? "Developer access" : "Viewer · Read-only"}
            </span>
          </div>

          <main className="flex-1 px-4 sm:px-6 lg:px-8 py-4 max-w-[1440px] w-full mx-auto">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}

export function TechShell({
  initialUser,
  children,
}: {
  initialUser: TechSessionUserView;
  children: React.ReactNode;
}) {
  return (
    <AdminThemeProvider>
      <TechShellInner initialUser={initialUser}>{children}</TechShellInner>
    </AdminThemeProvider>
  );
}
