"use client";

import React, { useState } from "react";
import { MapPin, Plus, Check } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";

export default function AccountAddressesPage() {
  const [addresses, setAddresses] = useState([
    {
      id: "addr_1",
      fullName: "Girikumaran MS",
      phone: "+91 98765 43211",
      addressLine1: "19 District Avenue, Cyber City",
      addressLine2: "Apt 4B, Tower 2",
      city: "Bengaluru",
      state: "Karnataka",
      postalCode: "560100",
      isDefault: true,
      type: "Home",
    },
  ]);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newAddress, setNewAddress] = useState({
    fullName: "",
    phone: "",
    addressLine1: "",
    addressLine2: "",
    city: "",
    state: "Karnataka",
    postalCode: "",
    type: "Home",
  });

  const handleAddAddress = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAddress.fullName || !newAddress.addressLine1 || !newAddress.city) return;

    setAddresses([
      ...addresses,
      {
        id: `addr_${Date.now()}`,
        ...newAddress,
        isDefault: addresses.length === 0,
      },
    ]);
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
    });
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

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {addresses.map((addr) => (
          <div
            key={addr.id}
            className="p-5 bg-[#141414] border border-[#222] space-y-3 relative"
          >
            {addr.isDefault && (
              <span className="inline-block px-2 py-0.5 bg-white text-black text-[9px] font-mono font-bold uppercase tracking-wider">
                DEFAULT ADDRESS
              </span>
            )}

            <div className="space-y-1 text-xs font-mono text-neutral-300">
              <div className="text-sm font-bold uppercase text-white">{addr.fullName}</div>
              <p>{addr.addressLine1}</p>
              {addr.addressLine2 && <p>{addr.addressLine2}</p>}
              <p>{addr.city}, {addr.state} - {addr.postalCode}</p>
              <p className="text-neutral-400">Phone: {addr.phone}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Add Address Modal */}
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
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="City"
              value={newAddress.city}
              onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })}
              required
            />
            <Input
              label="PIN Code"
              value={newAddress.postalCode}
              onChange={(e) => setNewAddress({ ...newAddress, postalCode: e.target.value })}
              required
            />
          </div>
          <Button type="submit" variant="primary" size="md" className="w-full mt-4">
            SAVE ADDRESS
          </Button>
        </form>
      </Modal>
    </div>
  );
}
