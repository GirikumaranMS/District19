"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  ChevronDown,
  Heart,
  LogOut,
  Menu,
  Moon,
  Package,
  Palette,
  Search,
  ShoppingBag,
  Sun,
  Truck,
  User,
  X,
} from "lucide-react";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { InstagramGlyph } from "@/components/ui/BrandSocialGlyphs";
import { InstagramDmLink } from "@/components/ui/InstagramDmProvider";
import { useCart } from "@/lib/store/cart-context";
import { useWishlist } from "@/lib/store/wishlist-context";
import { useAuth } from "@/lib/store/auth-context";
import { useStoreTheme } from "@/lib/store/store-theme-context";
import {
  COLLECTIONS_DROPDOWN_ITEMS,
  HEADER_INSTAGRAM_DM_URL,
  HEADER_WHATSAPP_URL,
  PRIMARY_NAV_ITEMS,
} from "@/config/navigation";
import siteConfig from "@/config/site";
import { prefetchSearchIndex } from "@/lib/search/client-index";
import { SearchModal } from "./SearchModal";

function IconTooltip({ label }: { label: string }) {
  return (
    <span
      role="tooltip"
      className="pointer-events-none hidden lg:block absolute top-full left-1/2 -translate-x-1/2 mt-1.5 px-2 py-1 rounded bg-[#181818] border border-[#2E2E2E] text-[10px] font-mono uppercase tracking-wider text-neutral-100 whitespace-nowrap opacity-0 group-hover/icon:opacity-100 transition-opacity shadow-lg z-50"
    >
      {label}
    </span>
  );
}

function HeaderInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { totalQuantity, openCart } = useCart();
  const { wishlistCount } = useWishlist();
  const { user, logout, openAuthModal } = useAuth();
  const { isLight, toggleTheme } = useStoreTheme();

  const [isSlim, setIsSlim] = useState(false);
  const [isCollectionsOpen, setIsCollectionsOpen] = useState(false);
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMobileCollectionsOpen, setIsMobileCollectionsOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [cartBump, setCartBump] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  const headerRef = useRef<HTMLElement>(null);
  const collectionsRef = useRef<HTMLDivElement>(null);
  const collectionsBtnRef = useRef<HTMLButtonElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const hamburgerRef = useRef<HTMLButtonElement>(null);
  const mobileDrawerRef = useRef<HTMLDivElement>(null);
  const prevCartQtyRef = useRef<number>(totalQuantity);
  const closeHoverTimerRef = useRef<number | null>(null);
  const hoverOpenedAtRef = useRef<number>(0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Cart bump animation when items are added
  useEffect(() => {
    if (totalQuantity > prevCartQtyRef.current) {
      setCartBump(true);
      const t = window.setTimeout(() => setCartBump(false), 350);
      prevCartQtyRef.current = totalQuantity;
      return () => window.clearTimeout(t);
    }
    prevCartQtyRef.current = totalQuantity;
  }, [totalQuantity]);

  // Close menus on route / query changes
  const queryString = searchParams.toString();
  useEffect(() => {
    setIsCollectionsOpen(false);
    setIsAccountOpen(false);
    setIsMobileMenuOpen(false);
  }, [pathname, queryString]);

  // Scroll behavior: add backdrop blur + stronger border once scrolled (> 24px), without height shift
  useEffect(() => {
    let ticking = false;

    const updateScroll = () => {
      ticking = false;
      setIsSlim(window.scrollY > 24);
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(updateScroll);
      }
    };

    updateScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Outside click & Escape for desktop dropdowns
  useEffect(() => {
    if (!isCollectionsOpen && !isAccountOpen) return;

    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (isCollectionsOpen && collectionsRef.current && !collectionsRef.current.contains(target)) {
        setIsCollectionsOpen(false);
      }
      if (isAccountOpen && accountRef.current && !accountRef.current.contains(target)) {
        setIsAccountOpen(false);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (isCollectionsOpen) {
          setIsCollectionsOpen(false);
          collectionsBtnRef.current?.focus();
        }
        if (isAccountOpen) {
          setIsAccountOpen(false);
        }
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isCollectionsOpen, isAccountOpen]);

  // Mobile drawer: body scroll lock, Escape close, and focus trap
  useEffect(() => {
    if (!isMobileMenuOpen) {
      document.body.style.overflow = "";
      return;
    }

    document.body.style.overflow = "hidden";
    const drawer = mobileDrawerRef.current;
    const focusables = () =>
      drawer
        ? Array.from(
            drawer.querySelectorAll<HTMLElement>(
              'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
            )
          )
        : [];

    const timer = window.setTimeout(() => {
      focusables()[0]?.focus();
    }, 20);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setIsMobileMenuOpen(false);
        hamburgerRef.current?.focus();
        return;
      }
      if (e.key === "Tab") {
        const list = focusables();
        if (list.length === 0) return;
        const first = list[0];
        const last = list[list.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [isMobileMenuOpen]);

  // Determine active nav state including child routes & query-filtered Shop routes
  const shopSort = searchParams.get("sort");
  const shopTag = searchParams.get("tag");
  const shopCategory = searchParams.get("category");

  const isNavItemActive = (id: string) => {
    if (id === "shop-all") {
      return (
        pathname === "/shop" &&
        shopSort !== "newest" &&
        !shopTag &&
        !shopCategory
      );
    }
    if (id === "new-arrivals") {
      return (pathname === "/shop" && shopSort === "newest") || pathname === "/category/oversized";
    }
    if (id === "custom-studio") {
      return pathname === "/customize" || pathname === "/custom-studio";
    }
    if (id === "collections") {
      return (
        pathname.startsWith("/collections") ||
        (pathname.startsWith("/category/") && pathname !== "/category/oversized") ||
        (pathname === "/shop" && (Boolean(shopTag) || Boolean(shopCategory)))
      );
    }
    return false;
  };

  const openCollectionsWithHover = () => {
    if (closeHoverTimerRef.current) {
      window.clearTimeout(closeHoverTimerRef.current);
      closeHoverTimerRef.current = null;
    }
    if (!isCollectionsOpen) {
      hoverOpenedAtRef.current = Date.now();
      setIsCollectionsOpen(true);
    }
  };

  const scheduleCollectionsClose = () => {
    if (closeHoverTimerRef.current) window.clearTimeout(closeHoverTimerRef.current);
    closeHoverTimerRef.current = window.setTimeout(() => {
      setIsCollectionsOpen(false);
    }, 120);
  };

  const handleCollectionsKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setIsCollectionsOpen(true);
      window.setTimeout(() => {
        const firstLink = collectionsRef.current?.querySelector<HTMLAnchorElement>("#collections-dropdown a");
        firstLink?.focus();
      }, 10);
    }
  };

  const handleDropdownItemKeyDown = (e: React.KeyboardEvent<HTMLAnchorElement>) => {
    const items = Array.from(
      collectionsRef.current?.querySelectorAll<HTMLAnchorElement>("#collections-dropdown a") || []
    );
    const idx = items.indexOf(e.currentTarget);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      items[(idx + 1) % items.length]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (idx <= 0) {
        setIsCollectionsOpen(false);
        collectionsBtnRef.current?.focus();
      } else {
        items[idx - 1]?.focus();
      }
    }
  };

  const formatBadgeCount = (count: number) => (count > 9 ? "9+" : String(count));

  const tapTargetClass =
    "relative min-w-[44px] min-h-[44px] px-1 inline-flex flex-col items-center justify-center rounded-full text-neutral-200 hover:text-amber-400 hover:bg-white/[0.04] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 group/icon flex-shrink-0";

  const desktopNavClass = (isActive: boolean) =>
    `relative inline-flex items-center gap-1 py-2 text-[14px] font-semibold tracking-[0.06em] uppercase whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded after:content-[''] after:absolute after:bottom-0 after:left-0 after:w-full after:h-[2px] after:bg-amber-400 after:origin-left after:transition-transform after:duration-200 motion-reduce:after:transition-none ${
      isActive
        ? "text-white after:scale-x-100"
        : "text-neutral-200 hover:text-white after:scale-x-0 hover:after:scale-x-100"
    }`;

  return (
    <>
      {/* Sticky header: 60px mobile, 72px desktop; announcement bar sits directly below and scrolls away */}
      <header
        ref={headerRef}
        className={`sticky top-0 z-40 h-[var(--header-h)] w-full transition-[background-color,border-color] duration-200 ease-out ${
          isSlim
            ? "bg-[rgba(10,10,10,0.88)] backdrop-blur-md border-b border-white/20 shadow-lg"
            : "bg-[#0A0A0A] border-b border-white/10"
        }`}
      >
        <div className="d19-container h-full grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          {/* LEFT: Mobile Hamburger (<1024px) | Brand Logo (>=1024px) */}
          <div className="flex items-center justify-start min-w-0">
            <button
              ref={hamburgerRef}
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={isMobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              className="lg:hidden min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full text-neutral-200 hover:text-amber-400 hover:bg-white/[0.04] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 transition-colors"
            >
              <Menu className="w-[22px] h-[22px]" strokeWidth={1.75} />
            </button>

            <Link
              href="/"
              className="hidden lg:inline-flex items-center gap-2.5 group rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <div
                data-store-keep-dark="true"
                className="relative w-9 h-9 rounded-full overflow-hidden border border-neutral-700 bg-neutral-900 group-hover:border-white transition-colors flex-shrink-0"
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
              <div className="flex flex-col min-w-0">
                <span className="text-lg font-black tracking-tight text-white uppercase select-none leading-none flex items-center">
                  DISTRICT<span className="text-amber-400">19</span>
                </span>
                <span
                  className={`${
                    pathname === "/" ? "hidden" : "hidden lg:block"
                  } text-[9px] font-mono tracking-[0.1em] uppercase text-neutral-300 mt-1 whitespace-nowrap`}
                >
                  {siteConfig.tagline}
                </span>
              </div>
            </Link>
          </div>

            {/* CENTER: Centered Logo (<1024px) | 4-Item Primary Nav (>=1024px) */}
            <div className="flex items-center justify-center">
              <Link
                href="/"
                className="lg:hidden inline-flex items-center gap-2 group rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <div
                  data-store-keep-dark="true"
                  className="relative w-8 h-8 rounded-full overflow-hidden border border-neutral-700 bg-neutral-900 flex-shrink-0"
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
                <span className="text-base font-black tracking-tight text-white uppercase select-none leading-none flex items-center">
                  DISTRICT<span className="text-amber-400">19</span>
                </span>
              </Link>

              <nav aria-label="Primary" className="hidden lg:flex items-center gap-6 xl:gap-8">
                {PRIMARY_NAV_ITEMS.map((item) => {
                  const active = isNavItemActive(item.id);

                  if (item.children) {
                    return (
                      <div
                        key={item.id}
                        ref={collectionsRef}
                        className="relative"
                        onMouseEnter={openCollectionsWithHover}
                        onMouseLeave={scheduleCollectionsClose}
                      >
                        <button
                          ref={collectionsBtnRef}
                          type="button"
                          aria-expanded={isCollectionsOpen}
                          aria-controls="collections-dropdown"
                          onClick={() => {
                            if (Date.now() - hoverOpenedAtRef.current < 350) {
                              setIsCollectionsOpen(true);
                              return;
                            }
                            setIsCollectionsOpen((o) => !o);
                          }}
                          onKeyDown={handleCollectionsKeyDown}
                          className={desktopNavClass(active || isCollectionsOpen)}
                        >
                          <span>{item.label}</span>
                          <ChevronDown
                            className={`w-3.5 h-3.5 transition-transform duration-150 ${
                              isCollectionsOpen ? "rotate-180 text-amber-400" : ""
                            }`}
                          />
                        </button>

                        {isCollectionsOpen && (
                          <div
                            id="collections-dropdown"
                            role="region"
                            aria-label="Collections menu"
                            className="absolute left-1/2 -translate-x-1/2 top-full pt-2.5 w-64 z-50"
                          >
                            <div className="bg-[#101010] border border-[#262626] rounded-2xl shadow-2xl p-2 space-y-0.5">
                              {COLLECTIONS_DROPDOWN_ITEMS.map((sub) => (
                                <Link
                                  key={sub.href}
                                  href={sub.href}
                                  onClick={() => setIsCollectionsOpen(false)}
                                  onKeyDown={handleDropdownItemKeyDown}
                                  className="block px-3 py-2.5 rounded-xl hover:bg-[#1B1B1B] focus:bg-[#1B1B1B] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 transition-colors group"
                                >
                                  <span className="block text-[13px] font-semibold tracking-[0.05em] uppercase text-neutral-100 group-hover:text-amber-400">
                                    {sub.label}
                                  </span>
                                  {sub.description && (
                                    <span className="block text-[11px] text-neutral-400 mt-0.5">
                                      {sub.description}
                                    </span>
                                  )}
                                </Link>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  }

                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      className={desktopNavClass(active)}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
            </div>

            {/* RIGHT: Theme Toggle -> Search -> Wishlist (desktop) -> Account (desktop) -> Bag */}
            <div className="flex items-center justify-end gap-2">
              {/* 0. Storefront Light / Dark Theme Toggle */}
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={isLight ? "Switch to dark theme" : "Switch to light theme"}
                title={isLight ? "Switch to dark theme" : "Switch to light theme"}
                className={`hidden sm:inline-flex ${tapTargetClass}`}
              >
                <span className="relative inline-flex items-center justify-center">
                  {isLight ? (
                    <Moon className="w-[20px] h-[20px]" strokeWidth={1.75} />
                  ) : (
                    <Sun className="w-[20px] h-[20px]" strokeWidth={1.75} />
                  )}
                </span>
                <span
                  data-testid="header-icon-label"
                  className="hidden xl:block text-[10px] font-medium uppercase tracking-[0.05em] leading-none mt-1"
                >
                  {isLight ? "Dark" : "Light"}
                </span>
                <IconTooltip label={isLight ? "Dark theme" : "Light theme"} />
              </button>

              {/* 1. Search */}
              <button
                type="button"
                onClick={() => setIsSearchOpen(true)}
                onMouseEnter={() => prefetchSearchIndex()}
                onFocus={() => prefetchSearchIndex()}
                aria-label="Search catalog"
                className={tapTargetClass}
              >
                <span className="relative inline-flex items-center justify-center">
                  <Search className="w-[22px] h-[22px]" strokeWidth={1.75} />
                </span>
                <span
                  data-testid="header-icon-label"
                  className="hidden xl:block text-[10px] font-medium uppercase tracking-[0.05em] leading-none mt-1"
                >
                  Search
                </span>
                <IconTooltip label="Search" />
              </button>

              {/* 2. Wishlist (desktop >=1024px; <1024px accesses via drawer) */}
              <Link
                href="/wishlist"
                prefetch={false}
                aria-label={`Wishlist${wishlistCount > 0 ? ` (${wishlistCount} items)` : ""}`}
                className={`hidden lg:inline-flex ${tapTargetClass}`}
              >
                <span className="relative inline-flex items-center justify-center">
                  <Heart className="w-[22px] h-[22px]" strokeWidth={1.75} />
                  {wishlistCount > 0 && (
                    <span
                      data-testid="wishlist-badge"
                      className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-amber-400 text-black text-[10px] font-black leading-none flex items-center justify-center animate-price-pop"
                    >
                      {formatBadgeCount(wishlistCount)}
                    </span>
                  )}
                </span>
                <span
                  data-testid="header-icon-label"
                  className="hidden xl:block text-[10px] font-medium uppercase tracking-[0.05em] leading-none mt-1"
                >
                  Wishlist
                </span>
                <IconTooltip label="Wishlist" />
              </Link>

              {/* 3. Account: signed out shows Login; signed in shows avatar + first name + dropdown */}
              <div ref={accountRef} className="relative hidden lg:block">
                {user ? (
                  <button
                    type="button"
                    onClick={() => setIsAccountOpen((o) => !o)}
                    aria-label="Account menu"
                    aria-expanded={isAccountOpen}
                    aria-controls="account-dropdown"
                    className={tapTargetClass}
                  >
                    <span className="relative w-[22px] h-[22px] rounded-full overflow-hidden bg-amber-400 text-black text-[11px] font-black flex items-center justify-center leading-none">
                      {user.avatar ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={user.avatar}
                          alt={user.name || "Account avatar"}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        (user.name?.trim()?.[0] || user.email?.trim()?.[0] || "U").toUpperCase()
                      )}
                    </span>
                    <span
                      data-testid="header-icon-label"
                      className="hidden xl:block text-[10px] font-medium uppercase tracking-[0.05em] leading-none mt-1 max-w-[68px] truncate"
                    >
                      {user.name?.trim().split(/\s+/)[0] || "Profile"}
                    </span>
                    {!isAccountOpen && <IconTooltip label={user.name || "Profile"} />}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => openAuthModal("account")}
                    aria-label="Login"
                    className={tapTargetClass}
                  >
                    <span className="relative inline-flex items-center justify-center">
                      <User className="w-[22px] h-[22px]" strokeWidth={1.75} />
                    </span>
                    <span
                      data-testid="header-icon-label"
                      className="hidden xl:block text-[10px] font-medium uppercase tracking-[0.05em] leading-none mt-1"
                    >
                      Login
                    </span>
                    <IconTooltip label="Login" />
                  </button>
                )}

                {user && isAccountOpen && (
                  <div
                    id="account-dropdown"
                    role="region"
                    aria-label="Account menu"
                    className="absolute right-0 top-full mt-2 w-56 bg-[#101010] border border-[#262626] rounded-2xl shadow-2xl p-2 z-50"
                  >
                    <div className="space-y-1">
                      <div className="px-3 py-2 border-b border-[#222222] mb-1">
                        <p className="text-xs font-bold text-white truncate">{user.name}</p>
                        <p className="text-[11px] text-neutral-400 truncate">{user.email}</p>
                      </div>
                      <Link
                        href="/account/orders"
                        prefetch={false}
                        onClick={() => setIsAccountOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded text-xs uppercase tracking-wider font-medium text-neutral-200 hover:bg-[#1B1B1B] hover:text-amber-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      >
                        <Package className="w-4 h-4" strokeWidth={1.75} />
                        <span>My Orders</span>
                      </Link>
                      <Link
                        href="/account/designs"
                        prefetch={false}
                        onClick={() => setIsAccountOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded text-xs uppercase tracking-wider font-medium text-neutral-200 hover:bg-[#1B1B1B] hover:text-amber-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      >
                        <Palette className="w-4 h-4" strokeWidth={1.75} />
                        <span>Saved Designs</span>
                      </Link>
                      <Link
                        href="/wishlist"
                        prefetch={false}
                        onClick={() => setIsAccountOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded text-xs uppercase tracking-wider font-medium text-neutral-200 hover:bg-[#1B1B1B] hover:text-amber-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      >
                        <Heart className="w-4 h-4" strokeWidth={1.75} />
                        <span>Wishlist</span>
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setIsAccountOpen(false);
                          void logout();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded text-xs uppercase tracking-wider font-medium text-red-400 hover:bg-red-950/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 text-left mt-1 border-t border-[#222222] pt-2.5"
                      >
                        <LogOut className="w-4 h-4" strokeWidth={1.75} />
                        <span>Logout</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* 4. Cart (Bag) */}
              <button
                type="button"
                onClick={() => openCart()}
                aria-label={`Shopping bag${totalQuantity > 0 ? ` (${totalQuantity} items)` : ""}`}
                className={`${tapTargetClass} ${cartBump && !prefersReducedMotion ? "scale-110" : "scale-100"} transition-transform`}
              >
                <span className="relative inline-flex items-center justify-center">
                  <ShoppingBag className="w-[22px] h-[22px]" strokeWidth={1.75} />
                  {totalQuantity > 0 && (
                    <span
                      data-testid="cart-badge"
                      className={`absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-amber-400 text-black text-[10px] font-black leading-none flex items-center justify-center ${
                        cartBump && !prefersReducedMotion ? "animate-price-pop" : ""
                      }`}
                    >
                      {formatBadgeCount(totalQuantity)}
                    </span>
                  )}
                </span>
                <span
                  data-testid="header-icon-label"
                  className="hidden xl:block text-[10px] font-medium uppercase tracking-[0.05em] leading-none mt-1"
                >
                  Bag
                </span>
                <IconTooltip label="Bag" />
              </button>
            </div>
          </div>
      </header>

      {/* Mobile Slide-In Navigation Drawer (< 1024px) */}
      {isMobileMenuOpen && (
        <div
          id="mobile-nav-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
          className="lg:hidden fixed inset-0 z-50 flex"
        >
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/80 backdrop-blur-sm"
            onClick={() => setIsMobileMenuOpen(false)}
            aria-hidden="true"
          />

          {/* Drawer Panel */}
          <div
            ref={mobileDrawerRef}
            className="relative w-4/5 max-w-sm bg-[#0E0E0E] border-r border-[#262626] rounded-r-3xl h-full p-5 flex flex-col justify-between z-10 overflow-y-auto motion-safe:animate-fade-in"
          >
            <div className="space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-[#222222]">
                <span className="text-lg font-black uppercase tracking-tight text-white">
                  DISTRICT<span className="text-amber-400">19</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    hamburgerRef.current?.focus();
                  }}
                  aria-label="Close navigation menu"
                  className="w-11 h-11 inline-flex items-center justify-center rounded-full text-neutral-300 hover:text-white hover:bg-white/[0.06] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <nav aria-label="Mobile primary" className="space-y-1.5">
                {PRIMARY_NAV_ITEMS.map((item) => {
                  if (item.children) {
                    return (
                      <div key={item.id} className="border-b border-[#1E1E1E]">
                        <button
                          type="button"
                          aria-expanded={isMobileCollectionsOpen}
                          aria-controls="mobile-collections-accordion"
                          onClick={() => setIsMobileCollectionsOpen((v) => !v)}
                          className="w-full min-h-[44px] flex items-center justify-between py-2.5 text-[13px] font-medium uppercase tracking-[0.06em] text-neutral-200 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                        >
                          <span>{item.label}</span>
                          <ChevronDown
                            className={`w-4 h-4 transition-transform ${
                              isMobileCollectionsOpen ? "rotate-180 text-amber-400" : ""
                            }`}
                          />
                        </button>
                        {isMobileCollectionsOpen && (
                          <div id="mobile-collections-accordion" className="pl-3 pb-3 space-y-1">
                            {COLLECTIONS_DROPDOWN_ITEMS.map((sub) => (
                              <Link
                                key={sub.href}
                                href={sub.href}
                                className="min-h-[44px] flex items-center px-2 text-xs uppercase tracking-wider text-neutral-300 hover:text-amber-400 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                              >
                                {sub.label}
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  }

                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      className="min-h-[44px] flex items-center text-[13px] font-medium uppercase tracking-[0.06em] text-neutral-200 hover:text-white border-b border-[#1E1E1E] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                    >
                      {item.label}
                    </Link>
                  );
                })}

                <Link
                  href="/wishlist"
                  prefetch={false}
                  className="min-h-[44px] flex items-center justify-between text-[13px] font-medium uppercase tracking-[0.06em] text-neutral-200 hover:text-white border-b border-[#1E1E1E] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <span className="inline-flex items-center gap-2">
                    <Heart className="w-4 h-4" />
                    Wishlist
                  </span>
                  {wishlistCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-400 text-black text-[10px] font-black">
                      {wishlistCount}
                    </span>
                  )}
                </Link>

                <Link
                  href="/track-order"
                  className="min-h-[44px] flex items-center gap-2 text-[13px] font-medium uppercase tracking-[0.06em] text-neutral-200 hover:text-white border-b border-[#1E1E1E] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <Truck className="w-4 h-4" />
                  <span>Track Order</span>
                </Link>

                <a
                  href={HEADER_WHATSAPP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Chat with District19 on WhatsApp, opens in a new tab"
                  className="min-h-[44px] flex items-center gap-2 text-[13px] font-medium uppercase tracking-[0.06em] text-emerald-400 hover:text-emerald-300 border-b border-[#1E1E1E] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <WhatsAppIcon variant="outline" size={16} />
                  <span>Chat on WhatsApp</span>
                </a>

                <InstagramDmLink
                  href={HEADER_INSTAGRAM_DM_URL}
                  aria-label="DM District19 on Instagram, opens in a new tab"
                  className="min-h-[44px] flex items-center gap-2 text-[13px] font-medium uppercase tracking-[0.06em] text-neutral-200 hover:text-amber-400 border-b border-[#1E1E1E] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <InstagramGlyph className="w-4 h-4" />
                  <span>DM on Instagram</span>
                </InstagramDmLink>

                <button
                  type="button"
                  onClick={toggleTheme}
                  className="w-full min-h-[44px] flex items-center justify-between text-[13px] font-medium uppercase tracking-[0.06em] text-neutral-200 hover:text-amber-400 border-b border-[#1E1E1E] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <span className="inline-flex items-center gap-2">
                    {isLight ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                    <span>{isLight ? "Switch to Dark Theme" : "Switch to Light Theme"}</span>
                  </span>
                </button>
              </nav>
            </div>

            {/* Bottom Account Section */}
            <div className="pt-5 border-t border-[#222222] space-y-2.5">
              {user ? (
                <div className="space-y-2">
                  <p className="text-xs text-neutral-300">
                    Signed in as <strong className="text-white">{user.name}</strong>
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    <Link
                      href="/account/orders"
                      prefetch={false}
                      className="min-h-[44px] flex items-center justify-center bg-[#181818] border border-[#2A2A2A] text-white font-bold text-[11px] uppercase tracking-wider rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                    >
                      Orders
                    </Link>
                    <Link
                      href="/account/designs"
                      prefetch={false}
                      className="min-h-[44px] flex items-center justify-center bg-[#181818] border border-[#2A2A2A] text-white font-bold text-[11px] uppercase tracking-wider rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                    >
                      Designs
                    </Link>
                    <Link
                      href="/account/addresses"
                      prefetch={false}
                      className="min-h-[44px] flex items-center justify-center bg-[#181818] border border-[#2A2A2A] text-white font-bold text-[11px] uppercase tracking-wider rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                    >
                      Addresses
                    </Link>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      void logout();
                    }}
                    className="w-full min-h-[44px] flex items-center justify-center gap-2 border border-red-900/70 text-red-400 font-bold text-xs uppercase tracking-wider rounded-full hover:bg-red-950/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      openAuthModal("account", undefined, "login");
                    }}
                    className="min-h-[44px] flex items-center justify-center bg-[#181818] border border-[#2a2a2a] text-white font-bold text-xs uppercase tracking-wider rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      openAuthModal("account", undefined, "register");
                    }}
                    className="min-h-[44px] flex items-center justify-center bg-amber-400 text-black font-bold text-xs uppercase tracking-wider rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    Create Account
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Global Search Overlay Modal */}
      <SearchModal isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
    </>
  );
}

export function Header() {
  // Remove unused MapPin & isHidden ref warnings cleanly
  return (
    <Suspense
      fallback={
        <div className="sticky top-0 z-40 h-[60px] lg:h-[72px] w-full bg-[#0A0A0A] border-b border-white/10" />
      }
    >
      <HeaderInner />
    </Suspense>
  );
}
