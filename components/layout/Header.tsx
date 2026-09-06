"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search, ShoppingBag, Heart, User, Menu, X, ShieldCheck } from "lucide-react";
import { useCart } from "@/lib/store/cart-context";
import { useWishlist } from "@/lib/store/wishlist-context";
import { useAuth } from "@/lib/store/auth-context";
import { SearchModal } from "./SearchModal";

export function Header() {
  const pathname = usePathname();
  const { totalQuantity, openCart } = useCart();
  const { wishlistCount } = useWishlist();
  const { user, isAdmin } = useAuth();

  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Close mobile menu on route change
  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [pathname]);

  const navLinks = [
    { name: "New Arrivals", href: "/category/oversized?sort=newest" },
    { name: "Shop All", href: "/shop" },
    { name: "Custom Studio", href: "/customize", isSpecial: true },
    { name: "Collections", href: "/collections" },
    { name: "Best Sellers", href: "/shop?sort=bestseller" },
    { name: "Graphic Tees", href: "/category/graphic-tees" },
    { name: "Limited Drops", href: "/category/limited-drops" },
  ];

  return (
    <>
      <header
        className={`sticky top-0 z-40 transition-all duration-300 ${
          isScrolled
            ? "bg-[#0A0A0A]/95 backdrop-blur-md border-b border-[#222222] py-3 shadow-xl"
            : "bg-[#0A0A0A] border-b border-[#1a1a1a] py-4"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          {/* Left: Mobile Menu Trigger & Brand Logo */}
          <div className="flex items-center gap-3 sm:gap-4 flex-shrink-0">
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="xl:hidden p-2 -ml-2 text-white hover:text-neutral-300 transition-colors"
              aria-label="Toggle Navigation Menu"
            >
              {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>

            <Link href="/" className="flex items-center gap-2.5 sm:gap-3 group flex-shrink-0">
              <div className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-full overflow-hidden border border-neutral-700 bg-neutral-900 group-hover:border-white transition-colors flex-shrink-0">
                <Image
                  src="/images/logo.png"
                  alt="District19 Logo"
                  fill
                  priority
                  unoptimized
                  className="object-cover"
                />
              </div>
              <div className="flex flex-col">
                <span className="text-lg sm:text-xl font-black tracking-tight text-white uppercase select-none leading-none flex items-center">
                  DISTRICT<span className="text-amber-400">19</span>
                </span>
                <span className="text-[8px] sm:text-[9px] font-mono tracking-widest uppercase text-neutral-400 mt-0.5 whitespace-nowrap">
                  WEAR YOUR IDENTITY
                </span>
              </div>
            </Link>
          </div>

          {/* Center: Desktop Navigation Links */}
          <nav className="hidden xl:flex items-center gap-5 2xl:gap-7 justify-center">
            {navLinks.map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.name}
                  href={link.href}
                  className={`text-[11px] 2xl:text-xs uppercase font-bold tracking-widest transition-colors duration-150 relative py-1 whitespace-nowrap ${
                    isActive ? "text-white" : "text-neutral-400 hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    {link.name}
                    {link.isSpecial && (
                      <span className="text-[8px] px-1.5 py-0.5 bg-amber-400 text-black font-black uppercase tracking-normal">
                        CUSTOM
                      </span>
                    )}
                  </span>
                  {isActive && (
                    <span className="absolute bottom-0 left-0 w-full h-[2px] bg-white animate-fade-in" />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right: Action Icons */}
          <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
            {/* Search Button */}
            <button
              onClick={() => setIsSearchOpen(true)}
              className="p-2 text-neutral-300 hover:text-white transition-colors"
              aria-label="Search Catalog"
            >
              <Search className="w-5 h-5" />
            </button>

            {/* Admin Badge Shortcut */}
            <Link
              href="/admin"
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 bg-amber-500/10 border border-amber-500/30 text-amber-400 text-[10px] font-mono font-bold uppercase rounded-none hover:bg-amber-500/20 transition-colors"
              title="Admin Control Panel"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Admin</span>
            </Link>

            {/* Account Link */}
            <Link
              href={user ? "/account" : "/login"}
              className="p-2 text-neutral-300 hover:text-white transition-colors relative"
              aria-label="Account"
            >
              <User className="w-5 h-5" />
              {user && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-emerald-500 rounded-full ring-2 ring-black" />
              )}
            </Link>

            {/* Wishlist Link */}
            <Link
              href="/wishlist"
              className="p-2 text-neutral-300 hover:text-white transition-colors relative"
              aria-label="Wishlist"
            >
              <Heart className="w-5 h-5" />
              {wishlistCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-neutral-800 border border-neutral-600 text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
                  {wishlistCount}
                </span>
              )}
            </Link>

            {/* Cart Button */}
            <button
              onClick={openCart}
              className="p-2 text-white hover:text-neutral-300 transition-colors relative bg-[#181818] border border-[#2a2a2a] px-3.5 py-2 flex items-center gap-2 group"
              aria-label="Shopping Cart"
            >
              <ShoppingBag className="w-4 h-4 text-white group-hover:scale-110 transition-transform" />
              <span className="text-xs font-mono font-bold tracking-wider">
                {totalQuantity}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Slideout Menu */}
      {isMobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/80 backdrop-blur-sm"
            onClick={() => setIsMobileMenuOpen(false)}
          />

          {/* Drawer Panel */}
          <div className="relative w-4/5 max-w-sm bg-[#0E0E0E] border-r border-[#262626] h-full p-6 flex flex-col justify-between z-10 animate-fade-in">
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-[#222222]">
                <span className="text-xl font-black uppercase tracking-tighter text-white">
                  DISTRICT<span className="text-neutral-400">19</span>
                </span>
                <button
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="p-1 text-neutral-400 hover:text-white"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              {/* Navigation list */}
              <nav className="space-y-4">
                {navLinks.map((link) => (
                  <Link
                    key={link.name}
                    href={link.href}
                    className="block text-sm font-bold uppercase tracking-widest text-neutral-300 hover:text-white py-2 border-b border-[#1a1a1a]"
                  >
                    {link.name}
                  </Link>
                ))}
              </nav>

              <div className="pt-2 space-y-2">
                <Link
                  href="/size-guide"
                  className="block text-xs uppercase tracking-wider text-neutral-400 hover:text-white py-1.5"
                >
                  Size Guide & Measurements
                </Link>
                <Link
                  href="/about"
                  className="block text-xs uppercase tracking-wider text-neutral-400 hover:text-white py-1.5"
                >
                  Our Story
                </Link>
                <Link
                  href="/contact"
                  className="block text-xs uppercase tracking-wider text-neutral-400 hover:text-white py-1.5"
                >
                  Support & Contact
                </Link>
              </div>
            </div>

            {/* Bottom User Area */}
            <div className="pt-6 border-t border-[#222222] space-y-3">
              {user ? (
                <div className="space-y-2">
                  <p className="text-xs text-neutral-400">
                    Logged in as <strong className="text-white">{user.name}</strong>
                  </p>
                  <Link
                    href="/account"
                    className="block text-center py-2.5 bg-white text-black font-bold text-xs uppercase tracking-wider"
                  >
                    My Account
                  </Link>
                  {isAdmin && (
                    <Link
                      href="/admin"
                      className="block text-center py-2.5 bg-[#222222] text-amber-400 font-bold text-xs uppercase tracking-wider border border-amber-500/30"
                    >
                      Admin Dashboard
                    </Link>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/login"
                    className="block text-center py-2.5 bg-[#181818] border border-[#2a2a2a] text-white font-bold text-xs uppercase tracking-wider"
                  >
                    Login
                  </Link>
                  <Link
                    href="/signup"
                    className="block text-center py-2.5 bg-white text-black font-bold text-xs uppercase tracking-wider"
                  >
                    Sign Up
                  </Link>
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
