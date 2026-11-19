"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search, ShoppingBag, Heart, User, Menu, X } from "lucide-react";
import { useCart } from "@/lib/store/cart-context";
import { useWishlist } from "@/lib/store/wishlist-context";
import { useAuth } from "@/lib/store/auth-context";
import { SearchModal } from "./SearchModal";

export function Header() {
  const pathname = usePathname();
  const { totalQuantity, openCart } = useCart();
  const { wishlistCount } = useWishlist();
  const { user } = useAuth();

  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [timeGreetingPrefix, setTimeGreetingPrefix] = useState("Hi");

  useEffect(() => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) setTimeGreetingPrefix("Good morning");
    else if (hour >= 12 && hour < 17) setTimeGreetingPrefix("Good afternoon");
    else if (hour >= 17 && hour < 22) setTimeGreetingPrefix("Good evening");
    else setTimeGreetingPrefix("Good night");
  }, []);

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
    { name: "Custom Studio", href: "/customize" },
    { name: "Collections", href: "/collections" },
    { name: "Best Sellers", href: "/shop?sort=bestseller" },
    { name: "Graphic Tees", href: "/category/graphic-tees" },
    { name: "Limited Drops", href: "/category/limited-drops" },
  ];

  return (
    <>
      <header
        className={`sticky top-0 z-40 transition-all duration-300 w-full ${
          isScrolled
            ? "bg-[#0A0A0A]/95 backdrop-blur-md border-b border-[#222222] py-3 shadow-xl"
            : "bg-[#0A0A0A] border-b border-[#1a1a1a] py-3.5 sm:py-4"
        }`}
      >
        <div className="w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4">
          {/* Left: Mobile Menu Trigger & Brand Logo */}
          <div className="flex items-center gap-2 sm:gap-4 flex-shrink-0">
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="xl:hidden p-1.5 sm:p-2 -ml-1 sm:-ml-2 text-white hover:text-neutral-300 transition-colors"
              aria-label="Toggle Navigation Menu"
            >
              {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>

            <Link href="/" className="flex items-center gap-2 sm:gap-3 group flex-shrink-0">
              <div className="relative w-8 h-8 sm:w-10 sm:h-10 rounded-full overflow-hidden border border-neutral-700 bg-neutral-900 group-hover:border-white transition-colors flex-shrink-0">
                <Image
                  src="/images/logo-transparent.png"
                  alt="District19 Logo"
                  fill
                  priority
                  unoptimized
                  className="object-contain p-0.5"
                />
              </div>
              <div className="flex flex-col">
                <span className="text-base sm:text-xl font-black tracking-tight text-white uppercase select-none leading-none flex items-center">
                  DISTRICT<span className="text-amber-400">19</span>
                </span>
                <span className="text-[7.5px] sm:text-[9px] font-mono tracking-widest uppercase text-neutral-400 mt-0.5 whitespace-nowrap">
                  WEAR YOUR IDENTITY
                </span>
              </div>
            </Link>
          </div>

          {/* Center: Desktop Navigation Links */}
          <nav className="hidden xl:flex items-center gap-3.5 2xl:gap-6 justify-center flex-1 mx-2">
            {navLinks.map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.name}
                  href={link.href}
                  className={`text-[11px] 2xl:text-xs uppercase font-bold tracking-wider 2xl:tracking-widest transition-colors duration-150 relative py-1 whitespace-nowrap ${
                    isActive ? "text-white" : "text-neutral-400 hover:text-white"
                  }`}
                >
                  {link.name}
                  {isActive && (
                    <span className="absolute bottom-0 left-0 w-full h-[2px] bg-white animate-fade-in" />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right: Action Icons */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 flex-shrink-0">
            {/* Search Button */}
            <button
              onClick={() => setIsSearchOpen(true)}
              className="p-1.5 sm:p-2 text-neutral-300 hover:text-white transition-colors flex-shrink-0"
              aria-label="Search Catalog"
            >
              <Search className="w-5 h-5" />
            </button>

            {/* Wishlist Link */}
            <Link
              href="/wishlist"
              className="p-1.5 sm:p-2 text-neutral-300 hover:text-white transition-colors relative flex-shrink-0"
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
              className="text-white hover:text-neutral-300 transition-colors relative bg-[#181818] border border-[#2a2a2a] px-2.5 sm:px-3.5 py-1.5 sm:py-2 flex items-center gap-1.5 sm:gap-2 group flex-shrink-0"
              aria-label="Shopping Cart"
            >
              <ShoppingBag className="w-4 h-4 text-white group-hover:scale-110 transition-transform" />
              <span className="text-xs font-mono font-bold tracking-wider">
                {totalQuantity}
              </span>
            </button>

            {/* Account Link (Last Right) */}
            <Link
              href={user ? "/account" : "/login"}
              className="p-1.5 sm:p-2 text-neutral-300 hover:text-white transition-colors relative flex-shrink-0"
              aria-label="Account"
            >
              <User className="w-5 h-5" />
              {user && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-emerald-500 rounded-full ring-2 ring-black" />
              )}
            </Link>
          </div>
        </div>
      </header>

      {/* Mobile Slideout Menu */}
      {isMobileMenuOpen && (
        <div className="xl:hidden fixed inset-0 z-50 flex">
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
                    {timeGreetingPrefix}, <strong className="text-white">{user.name}</strong>
                  </p>
                  <Link
                    href="/account"
                    className="block text-center py-2.5 bg-white text-black font-bold text-xs uppercase tracking-wider"
                  >
                    My Account
                  </Link>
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
