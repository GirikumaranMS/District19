"use client";

import React, { useState } from "react";
import { useAuth } from "@/lib/store/auth-context";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Check } from "lucide-react";

export default function AccountProfilePage() {
  const { user } = useAuth();
  const [name, setName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [saved, setSaved] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="space-y-6 max-w-xl">
      <div className="border-b border-[#222] pb-4">
        <h2 className="text-xl font-black uppercase tracking-tight text-white">
          PROFILE & SECURITY
        </h2>
        <p className="text-xs text-neutral-400 font-mono mt-1">
          Update your contact details and account credentials.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Full Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />

        <Input
          label="Email Address"
          type="email"
          value={email}
          disabled
          helperText="Email is locked to your account ID."
        />

        <Input
          label="Phone Number"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="+91 98765 43210"
        />

        <div className="pt-2 flex items-center gap-4">
          <Button type="submit" variant="primary" size="md">
            SAVE CHANGES
          </Button>
          {saved && (
            <span className="text-xs text-emerald-400 font-mono font-bold flex items-center gap-1">
              <Check className="w-4 h-4" /> Profile Updated
            </span>
          )}
        </div>
      </form>
    </div>
  );
}
