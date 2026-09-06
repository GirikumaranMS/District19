"use client";

import React, { useState } from "react";
import { Check, Settings, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export default function AdminSettingsPage() {
  const [storeName, setStoreName] = useState("District19");
  const [currencySymbol, setCurrencySymbol] = useState("₹");
  const [freeShippingThreshold, setFreeShippingThreshold] = useState("999");
  const [standardShippingFee, setStandardShippingFee] = useState("99");
  const [paymentProvider, setPaymentProvider] = useState("mock");
  const [orderEmailNotification, setOrderEmailNotification] = useState("orders@district19.in");
  const [isSaved, setIsSaved] = useState(false);

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 2000);
  };

  return (
    <div className="space-y-8 max-w-4xl animate-fade-in">
      <div className="border-b border-[#222] pb-6">
        <span className="text-xs font-mono font-bold tracking-widest uppercase text-neutral-400">
          Configuration & Policies
        </span>
        <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white mt-1">
          STORE SETTINGS
        </h1>
      </div>

      <form onSubmit={handleSaveSettings} className="space-y-6">
        {/* General Store Setup */}
        <div className="p-6 bg-[#0E0E0E] border border-[#222] space-y-4">
          <h3 className="text-sm font-mono font-bold uppercase tracking-widest text-white border-b border-[#222] pb-2">
            1. General Store Identity
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Store Brand Name"
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
            />
            <Input
              label="Primary Currency Symbol"
              value={currencySymbol}
              onChange={(e) => setCurrencySymbol(e.target.value)}
            />
          </div>
        </div>

        {/* Shipping Thresholds */}
        <div className="p-6 bg-[#0E0E0E] border border-[#222] space-y-4">
          <h3 className="text-sm font-mono font-bold uppercase tracking-widest text-white border-b border-[#222] pb-2">
            2. Shipping & Delivery Thresholds
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Free Shipping Order Threshold (INR)"
              type="number"
              value={freeShippingThreshold}
              onChange={(e) => setFreeShippingThreshold(e.target.value)}
            />
            <Input
              label="Standard Shipping Fee (INR)"
              type="number"
              value={standardShippingFee}
              onChange={(e) => setStandardShippingFee(e.target.value)}
            />
          </div>
        </div>

        {/* Payment Gateway Configuration */}
        <div className="p-6 bg-[#0E0E0E] border border-[#222] space-y-4">
          <h3 className="text-sm font-mono font-bold uppercase tracking-widest text-white border-b border-[#222] pb-2">
            3. Payment Processing Architecture
          </h3>
          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-neutral-300">
              Active Payment Gateway Provider
            </label>
            <select
              value={paymentProvider}
              onChange={(e) => setPaymentProvider(e.target.value)}
              className="w-full bg-[#141414] border border-[#2a2a2a] px-3 py-3 text-xs font-mono uppercase text-white focus:outline-none focus:border-white"
            >
              <option value="mock">MOCK GATEWAY / INSTANT SIMULATOR (RECOMMENDED FOR LOCAL DEMO)</option>
              <option value="razorpay">RAZORPAY INDIA (LIVE & TEST API KEYS)</option>
              <option value="stripe">STRIPE PAYMENTS (INTERNATIONAL CARDS)</option>
            </select>
          </div>
          <p className="text-xs text-neutral-500 font-mono">
            Mock gateway enables seamless zero-friction checkout testing without needing live bank credentials.
          </p>
        </div>

        {/* WhatsApp & Live Chat Configuration */}
        <div className="p-6 bg-[#0E0E0E] border border-[#222] space-y-4">
          <h3 className="text-sm font-mono font-bold uppercase tracking-widest text-white border-b border-[#222] pb-2 flex items-center justify-between">
            <span>4. WhatsApp Live Chat & Direct Inquiries</span>
            <span className="text-[10px] text-emerald-400 bg-emerald-950 px-2 py-0.5 border border-emerald-800">
              ACTIVE
            </span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Support WhatsApp Number (with country code)"
              placeholder="919876543210"
              value="+91 98765 43210"
              readOnly
            />
            <Input
              label="Default Customer Welcome Greeting"
              value="Hi District19 Team, I have an inquiry about custom orders & sizing."
              readOnly
            />
          </div>
          <p className="text-xs text-neutral-500 font-mono">
            Floating chat widget and product direct inquiry buttons automatically link to this WhatsApp line.
          </p>
        </div>

        {/* Email Notifications */}
        <div className="p-6 bg-[#0E0E0E] border border-[#222] space-y-4">
          <h3 className="text-sm font-mono font-bold uppercase tracking-widest text-white border-b border-[#222] pb-2">
            5. Transactional Email Dispatch
          </h3>
          <Input
            label="From Dispatch Address"
            value={orderEmailNotification}
            onChange={(e) => setOrderEmailNotification(e.target.value)}
          />
        </div>

        <div className="flex items-center gap-4">
          <Button type="submit" variant="primary" size="lg" className="text-xs tracking-widest px-8">
            SAVE STORE SETTINGS
          </Button>
          {isSaved && (
            <span className="text-xs text-emerald-400 font-mono font-bold flex items-center gap-1">
              <Check className="w-4 h-4" /> Settings Persisted!
            </span>
          )}
        </div>
      </form>
    </div>
  );
}
