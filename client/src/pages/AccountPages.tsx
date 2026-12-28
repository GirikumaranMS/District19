import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { LogOut, MapPin, Package, Palette, Plus, Trash2, User } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ProductCard } from "@/components/products/ProductCard";
import { authApi } from "@/services/api";
import { useAuthStore } from "@/stores/auth-store";
import { useWishlistStore } from "@/stores/wishlist-store";

export function AccountLayout({
  activeTab,
  children,
}: {
  activeTab: "overview" | "profile" | "addresses" | "orders" | "designs";
  children: React.ReactNode;
}) {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();

  if (!user) {
    return (
      <div className="d19-container py-20 text-center space-y-4">
        <h1 className="text-2xl font-black uppercase text-white">Sign In Required</h1>
        <p className="text-sm text-[#A3A3A3]">Access your profile, addresses, designs, and orders.</p>
        <Button asChild>
          <Link to="/login">Sign In</Link>
        </Button>
      </div>
    );
  }

  const tabs = [
    { key: "overview", label: "Overview", to: "/account", icon: User },
    { key: "profile", label: "Profile", to: "/account/profile", icon: User },
    { key: "addresses", label: "Addresses", to: "/account/addresses", icon: MapPin },
    { key: "orders", label: "Orders", to: "/account/orders", icon: Package },
    { key: "designs", label: "Saved Designs", to: "/account/designs", icon: Palette },
  ] as const;

  return (
    <div className="d19-container py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <span className="text-[11px] font-mono uppercase tracking-widest text-amber-400">
            {user.role.replace("_", " ")}
          </span>
          <h1 className="text-2xl sm:text-3xl font-black uppercase text-white">{user.fullName}</h1>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={async () => {
            await logout();
            navigate("/");
          }}
        >
          <LogOut className="w-3.5 h-3.5" /> Sign Out
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <nav className="lg:col-span-3 space-y-1.5">
          {tabs.map((t) => {
            const Icon = t.icon;
            return (
              <Link
                key={t.key}
                to={t.to}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-xs font-mono uppercase tracking-wider border ${
                  activeTab === t.key
                    ? "bg-amber-400 text-black border-amber-400 font-bold"
                    : "bg-[#111111] text-neutral-300 border-white/10 hover:border-white/30"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="lg:col-span-9">{children}</div>
      </div>
    </div>
  );
}

export function AccountOverviewPage() {
  const user = useAuthStore((s) => s.user);
  return (
    <AccountLayout activeTab="overview">
      <div className="p-6 rounded-xl border border-white/10 bg-[#111111] space-y-3">
        <h2 className="text-sm font-black uppercase text-white">Account Summary</h2>
        <p className="text-xs text-[#A3A3A3]">Signed in as {user?.email}.</p>
      </div>
    </AccountLayout>
  );
}

export function ProfilePage() {
  const { user, refreshUser } = useAuthStore();
  const [fullName, setFullName] = useState(user?.fullName || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await authApi.updateMe({ fullName, phone: phone || null });
      await refreshUser();
      toast.success("Profile updated.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to update profile");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AccountLayout activeTab="profile">
      <form
        onSubmit={handleSave}
        className="p-6 rounded-xl border border-white/10 bg-[#111111] space-y-4 max-w-lg"
      >
        <h2 className="text-sm font-black uppercase text-white">Profile Details</h2>
        <label className="block space-y-1 text-xs">
          <span className="font-mono uppercase text-neutral-400">Full Name</span>
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full h-10 rounded bg-[#0A0A0A] border border-white/15 px-3 text-white"
          />
        </label>
        <label className="block space-y-1 text-xs">
          <span className="font-mono uppercase text-neutral-400">Phone</span>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full h-10 rounded bg-[#0A0A0A] border border-white/15 px-3 text-white"
          />
        </label>
        <Button type="submit" disabled={saving}>
          {saving ? "Saving..." : "Save Changes"}
        </Button>
      </form>
    </AccountLayout>
  );
}

export function AddressesPage() {
  const qc = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const { data } = useQuery({
    queryKey: ["addresses"],
    queryFn: () => authApi.listAddresses(),
    enabled: Boolean(user),
    retry: false,
  });

  const [form, setForm] = useState({
    label: "Home",
    fullName: user?.fullName || "",
    phone: user?.phone || "",
    addressLine1: "",
    city: "",
    state: "",
    postalCode: "",
  });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await authApi.createAddress({
        ...form,
        addressLine2: null,
        country: "India",
        isDefault: false,
      });
      toast.success("Address saved.");
      setForm({ ...form, addressLine1: "", city: "", state: "", postalCode: "" });
      qc.invalidateQueries({ queryKey: ["addresses"] });
    } catch (err: any) {
      toast.error(err?.message || "Could not save address");
    }
  };

  return (
    <AccountLayout activeTab="addresses">
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(data?.data.addresses || []).map((addr) => (
            <div key={addr.id} className="p-4 rounded-xl border border-white/10 bg-[#111111] space-y-1 text-xs">
              <div className="flex justify-between font-bold text-white">
                <span>{addr.fullName}</span>
                <button
                  type="button"
                  aria-label="Delete address"
                  onClick={async () => {
                    await authApi.deleteAddress(addr.id);
                    qc.invalidateQueries({ queryKey: ["addresses"] });
                  }}
                  className="text-neutral-400 hover:text-red-400"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-[#A3A3A3]">{addr.addressLine1}</p>
              <p className="text-[#A3A3A3]">
                {addr.city}, {addr.state} - {addr.postalCode}
              </p>
              <p className="font-mono text-neutral-400">{addr.phone}</p>
            </div>
          ))}
        </div>

        <form
          onSubmit={handleAdd}
          className="p-6 rounded-xl border border-white/10 bg-[#111111] space-y-4 max-w-xl"
        >
          <h2 className="text-sm font-black uppercase text-white">Add Delivery Address</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <input
              placeholder="Full Name"
              required
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className="h-10 rounded bg-[#0A0A0A] border border-white/15 px-3 text-white"
            />
            <input
              placeholder="Phone (+91...)"
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="h-10 rounded bg-[#0A0A0A] border border-white/15 px-3 text-white"
            />
            <input
              placeholder="Street Address"
              required
              value={form.addressLine1}
              onChange={(e) => setForm({ ...form, addressLine1: e.target.value })}
              className="sm:col-span-2 h-10 rounded bg-[#0A0A0A] border border-white/15 px-3 text-white"
            />
            <input
              placeholder="City"
              required
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className="h-10 rounded bg-[#0A0A0A] border border-white/15 px-3 text-white"
            />
            <input
              placeholder="State"
              required
              value={form.state}
              onChange={(e) => setForm({ ...form, state: e.target.value })}
              className="h-10 rounded bg-[#0A0A0A] border border-white/15 px-3 text-white"
            />
            <input
              placeholder="PIN Code"
              required
              value={form.postalCode}
              onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
              className="h-10 rounded bg-[#0A0A0A] border border-white/15 px-3 text-white"
            />
          </div>
          <Button type="submit" size="sm">
            <Plus className="w-3.5 h-3.5" /> Save Address
          </Button>
        </form>
      </div>
    </AccountLayout>
  );
}

export function WishlistPage() {
  const items = useWishlistStore((s) => s.items);
  return (
    <div className="d19-container py-12 space-y-6">
      <h1 className="text-3xl font-black uppercase text-white">Saved Wishlist</h1>
      {items.length === 0 ? (
        <div className="p-8 rounded-xl border border-white/10 bg-[#111111] text-sm text-[#A3A3A3] space-y-3">
          <p>Your wishlist is empty.</p>
          <Button asChild variant="secondary" size="sm">
            <Link to="/shop">Browse Catalog</Link>
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {items.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
}
