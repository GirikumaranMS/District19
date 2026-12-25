"use client";

import React, { useEffect, useState } from "react";
import { Plus, Trash2, Check, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";

interface SavedAddress {
  id: string;
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
  type: string;
}

export default function AccountAddressesPage() {
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [newAddress, setNewAddress] = useState({
    fullName: "",
    phone: "",
    addressLine1: "",
    addressLine2: "",
    city: "",
    state: "Karnataka",
    postalCode: "",
    type: "Home",
    isDefault: false,
  });

  const loadAddresses = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/account/addresses");
      const data = await res.json();
      if (res.ok && Array.isArray(data.addresses)) {
        setAddresses(data.addresses);
      } else {
        setError(data.message || "Could not load saved addresses.");
      }
    } catch {
      setError("Network error loading addresses.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAddresses();
  }, []);

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAddress.fullName || !newAddress.addressLine1 || !newAddress.city) return;

    setIsSaving(true);
    setError("");
    try {
      const res = await fetch("/api/account/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-district19-client": "web" },
        body: JSON.stringify({
          ...newAddress,
          isDefault: newAddress.isDefault || addresses.length === 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "Could not save address.");
        return;
      }
      setIsModalOpen(false);
      setNewAddress({
        fullName: "",
        phone: "",
        addressLine1: "",
        addressLine2: "",
        city: "",
        state: "Karnataka",
        postalCode: "",
        type: "Home",
        isDefault: false,
      });
      await loadAddresses();
    } catch {
      setError("Network error saving address.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSetDefault = async (id: string) => {
    try {
      const res = await fetch(`/api/account/addresses/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", "x-district19-client": "web" },
        body: JSON.stringify({ isDefault: true }),
      });
      if (res.ok) {
        await loadAddresses();
      }
    } catch {}
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/account/addresses/${id}`, {
        method: "DELETE",
        headers: { "x-district19-client": "web" },
      });
      if (res.ok) {
        await loadAddresses();
      }
    } catch {}
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-[#222] pb-4">
        <div>
          <h2 className="text-xl font-black uppercase tracking-tight text-white">
            SAVED ADDRESSES
          </h2>
          <p className="text-xs text-neutral-400 font-mono mt-1">
            Manage your default shipping addresses for 1-click checkout.
          </p>
        </div>
        <Button
          variant="primary"
          size="sm"
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-2"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add New Address</span>
        </Button>
      </div>

      {error && (
        <div className="p-3 bg-red-950/60 border border-red-800 text-red-400 text-xs font-mono">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-12 flex items-center justify-center gap-2 text-xs font-mono text-neutral-400">
          <RefreshCw className="w-4 h-4 animate-spin" /> LOADING ADDRESSES...
        </div>
      ) : addresses.length === 0 ? (
        <div className="p-8 bg-[#141414] border border-[#222] text-center text-xs font-mono text-neutral-400">
          No shipping addresses saved yet. Click &ldquo;Add New Address&rdquo; to save one.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {addresses.map((addr) => (
            <div
              key={addr.id}
              className="p-5 bg-[#141414] border border-[#222] space-y-3 relative flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  {addr.isDefault ? (
                    <span className="inline-block px-2 py-0.5 bg-white text-black text-[9px] font-mono font-bold uppercase tracking-wider">
                      DEFAULT ADDRESS
                    </span>
                  ) : (
                    <span className="inline-block px-2 py-0.5 bg-[#1f1f1f] text-neutral-400 text-[9px] font-mono uppercase">
                      {addr.type}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDelete(addr.id)}
                    className="text-neutral-500 hover:text-red-400 p-1"
                    aria-label="Delete address"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-1 text-xs font-mono text-neutral-300">
                  <div className="text-sm font-bold uppercase text-white">{addr.fullName}</div>
                  <p>{addr.addressLine1}</p>
                  {addr.addressLine2 && <p>{addr.addressLine2}</p>}
                  <p>
                    {addr.city}, {addr.state} - {addr.postalCode}
                  </p>
                  <p className="text-neutral-400">Phone: {addr.phone}</p>
                </div>
              </div>

              {!addr.isDefault && (
                <button
                  type="button"
                  onClick={() => handleSetDefault(addr.id)}
                  className="text-left text-[11px] font-mono uppercase text-neutral-400 hover:text-white underline pt-2"
                >
                  <Check className="w-3 h-3 inline mr-1" /> Set as default
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="ADD NEW SHIPPING ADDRESS">
        <form onSubmit={handleAddAddress} className="space-y-4">
          <Input
            label="Full Name"
            value={newAddress.fullName}
            onChange={(e) => setNewAddress({ ...newAddress, fullName: e.target.value })}
            required
          />
          <Input
            label="Contact Phone"
            value={newAddress.phone}
            onChange={(e) => setNewAddress({ ...newAddress, phone: e.target.value })}
            required
          />
          <Input
            label="Street Address / Flat No."
            value={newAddress.addressLine1}
            onChange={(e) => setNewAddress({ ...newAddress, addressLine1: e.target.value })}
            required
          />
          <Input
            label="Apartment / Landmark"
            value={newAddress.addressLine2}
            onChange={(e) => setNewAddress({ ...newAddress, addressLine2: e.target.value })}
          />
          <div className="grid grid-cols-3 gap-3">
            <Input
              label="City"
              value={newAddress.city}
              onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })}
              required
            />
            <Input
              label="State"
              value={newAddress.state}
              onChange={(e) => setNewAddress({ ...newAddress, state: e.target.value })}
              required
            />
            <Input
              label="PIN Code"
              value={newAddress.postalCode}
              onChange={(e) => setNewAddress({ ...newAddress, postalCode: e.target.value })}
              required
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-mono text-neutral-300 cursor-pointer">
            <input
              type="checkbox"
              checked={newAddress.isDefault}
              onChange={(e) => setNewAddress({ ...newAddress, isDefault: e.target.checked })}
            />
            <span>Make default shipping address</span>
          </label>
          <Button type="submit" variant="primary" size="md" isLoading={isSaving} className="w-full mt-4">
            SAVE ADDRESS
          </Button>
        </form>
      </Modal>
    </div>
  );
}
