"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (email) setSubmitted(true);
  };

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-[#0E0E0E] border border-[#222222] p-8 space-y-6 animate-fade-in shadow-2xl">
        <div className="text-center space-y-2">
          <span className="text-[10px] font-mono font-bold tracking-widest text-neutral-400 uppercase">
            Security Reset
          </span>
          <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white">
            RESET PASSWORD
          </h1>
          <p className="text-xs text-neutral-400">
            Enter your account email to receive a password recovery link.
          </p>
        </div>

        {submitted ? (
          <div className="p-4 bg-emerald-950/60 border border-emerald-800 text-emerald-400 text-xs font-mono space-y-2">
            <div className="flex items-center gap-2 font-bold uppercase">
              <Check className="w-4 h-4" /> Reset Email Sent
            </div>
            <p className="text-neutral-300 font-sans">
              If an account exists for {email}, a recovery link has been dispatched to your inbox.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Account Email"
              type="email"
              placeholder="your@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <Button type="submit" variant="primary" size="lg" className="w-full text-xs tracking-widest">
              SEND RESET LINK
            </Button>
          </form>
        )}

        <div className="text-center pt-4 border-t border-[#222]">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs font-mono font-bold uppercase text-neutral-400 hover:text-white"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Login</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
