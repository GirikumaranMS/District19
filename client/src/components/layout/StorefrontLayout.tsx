import React from "react";
import { Link, Outlet } from "react-router-dom";
import { Heart, Menu, ShoppingBag, User, X } from "lucide-react";
import { useCartStore } from "@/stores/cart-store";
import { useAuthStore } from "@/stores/auth-store";
import { useUiStore } from "@/stores/ui-store";

const NAV_LINKS = [
  { label: "Shop All", to: "/shop" },
  { label: "Design Studio", to: "/design/oversized-tee" },
  { label: "Collections", to: "/collections/the-essentials" },
  { label: "Admin", to: "/admin" },
];

export function StorefrontLayout() {
  const { mobileMenuOpen, setMobileMenuOpen } = useUiStore();
  const cartItems = useCartStore((s) => s.items);
  const user = useAuthStore((s) => s.user);
  const bagCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#0A0A0A] text-[#F5F5F5]">
      {/* Announcement Bar */}
      <div className="w-full bg-[#111111] border-b border-white/10 py-1.5 text-center text-[11px] font-mono uppercase tracking-widest text-amber-400">
        DISTRICT19 · YOUR FIT. YOUR STORY. YOUR DISTRICT. · FREE SHIPPING ABOVE ₹500
      </div>

      {/* Main Header */}
      <header className="sticky top-0 z-40 w-full bg-[#0A0A0A]/95 backdrop-blur border-b border-white/10">
        <div className="d19-container h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle navigation menu"
              className="lg:hidden p-2 rounded hover:bg-white/10"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <Link to="/" className="flex items-center gap-2.5">
              <img
                src="/assets/logo.png"
                alt="DISTRICT19"
                className="w-8 h-8 rounded-full object-cover"
              />
              <span className="text-lg font-black tracking-tight uppercase text-white">
                DISTRICT<span className="text-amber-400">19</span>
              </span>
            </Link>
          </div>

          <nav aria-label="Primary" className="hidden lg:flex items-center gap-7">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="text-xs font-semibold uppercase tracking-[0.08em] text-[#F5F5F5] hover:text-amber-400 transition-colors"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <Link
              to="/wishlist"
              aria-label="Wishlist"
              className="p-2 rounded hover:bg-white/10 text-neutral-200 hover:text-amber-400"
            >
              <Heart className="w-5 h-5" />
            </Link>
            <Link
              to={user ? "/account" : "/login"}
              aria-label={user ? "My Account" : "Sign In"}
              className="p-2 rounded hover:bg-white/10 text-neutral-200 hover:text-amber-400 inline-flex items-center gap-1.5"
            >
              <User className="w-5 h-5" />
              {user && (
                <span className="hidden xl:inline text-[11px] font-mono uppercase text-amber-400">
                  {user.fullName.split(" ")[0]}
                </span>
              )}
            </Link>
            <Link
              to="/cart"
              aria-label="Shopping bag"
              className="relative p-2 rounded hover:bg-white/10 text-neutral-200 hover:text-amber-400"
            >
              <ShoppingBag className="w-5 h-5" />
              {bagCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-amber-400 text-black text-[10px] font-black flex items-center justify-center">
                  {bagCount}
                </span>
              )}
            </Link>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Mobile"
            className="lg:hidden border-t border-white/10 bg-[#111111] px-4 py-3 space-y-2"
          >
            {NAV_LINKS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className="block py-2 text-xs font-semibold uppercase tracking-widest text-[#F5F5F5] hover:text-amber-400"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-white/10 bg-[#0A0A0A] py-10">
        <div className="d19-container flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-400">
          <div>
            <span className="font-black text-white uppercase tracking-wider">DISTRICT19</span> — Your Fit. Your Story. Your District.
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <a href="mailto:district19official@gmail.com" className="hover:text-amber-400">
              district19official@gmail.com
            </a>
            <a href="tel:+919445377955" className="hover:text-amber-400">
              +91 94453 77955
            </a>
            <Link to="/privacy-policy" className="hover:text-amber-400">
              Privacy
            </Link>
            <Link to="/terms" className="hover:text-amber-400">
              Terms
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
