import React from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import {
  ArrowLeft,
  Boxes,
  Factory,
  LayoutDashboard,
  Package,
  ShieldAlert,
  Shirt,
  Truck,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/stores/auth-store";

const STAFF_ROLES = new Set(["admin", "production_staff", "order_staff"]);

const NAV_ITEMS = [
  { to: "/admin", end: true, label: "Dashboard", icon: LayoutDashboard },
  { to: "/admin/orders", label: "Orders", icon: Package },
  { to: "/admin/production", label: "Manufacturing", icon: Factory },
  { to: "/admin/inventory", label: "Inventory", icon: Boxes },
  { to: "/admin/products", label: "Catalog", icon: Shirt },
  { to: "/admin/shipping", label: "Shipments", icon: Truck },
  { to: "/admin/customers", label: "Customers", icon: Users },
];

export function AdminLayout() {
  const user = useAuthStore((s) => s.user);

  if (!user) {
    return (
      <div className="min-h-screen bg-[#0A0A0A] text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-xl border border-white/15 bg-[#111111] p-8 text-center space-y-4">
          <h1 className="text-xl font-black uppercase">Staff Authentication Required</h1>
          <p className="text-xs text-[#A3A3A3]">
            Sign in with your District19 admin, production, or order staff account.
          </p>
          <Button asChild className="w-full">
            <Link to="/login">Sign In</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (!STAFF_ROLES.has(user.role)) {
    return (
      <div className="min-h-screen bg-[#0A0A0A] text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-xl border border-red-500/30 bg-[#111111] p-8 text-center space-y-4">
          <ShieldAlert className="w-10 h-10 text-red-400 mx-auto" />
          <h1 className="text-xl font-black uppercase">403 · Forbidden</h1>
          <p className="text-xs text-[#A3A3A3]">
            This console is restricted to District19 staff roles. Signed in as customer{" "}
            <span className="text-white">{user.email}</span>.
          </p>
          <Button asChild variant="secondary">
            <Link to="/">Return to Storefront</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0A0A0A] text-neutral-100 flex flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="w-full md:w-64 border-b md:border-b-0 md:border-r border-white/10 bg-[#111111] flex flex-col shrink-0">
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <span className="text-sm font-black uppercase tracking-tight text-white">
              DISTRICT<span className="text-amber-400">19</span> OPS
            </span>
            <p className="text-[10px] font-mono uppercase text-neutral-400 mt-0.5">
              {user.role.replace("_", " ")}
            </p>
          </div>
          <Link to="/" className="text-xs font-mono text-neutral-400 hover:text-amber-400" title="Storefront">
            <ArrowLeft className="w-4 h-4" />
          </Link>
        </div>

        <nav className="p-3 flex md:flex-col gap-1 overflow-x-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-mono uppercase tracking-wider shrink-0 transition-colors ${
                    isActive
                      ? "bg-amber-400 text-black font-bold"
                      : "text-neutral-300 hover:bg-white/5 hover:text-white"
                  }`
                }
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="hidden md:block mt-auto p-4 border-t border-white/10 text-[11px] font-mono text-neutral-500">
          <p className="text-neutral-300 truncate">{user.fullName}</p>
          <p className="truncate">{user.email}</p>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 border-b border-white/10 px-6 flex items-center justify-between bg-[#0E0E0E]">
          <span className="text-xs font-mono uppercase tracking-widest text-neutral-400">
            In-House Manufacturing & Fulfillment
          </span>
          <Link
            to="/"
            className="text-xs font-mono text-amber-400 hover:underline flex items-center gap-1"
          >
            View Live Storefront
          </Link>
        </header>
        <main className="p-6 max-w-7xl w-full mx-auto flex-1">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
