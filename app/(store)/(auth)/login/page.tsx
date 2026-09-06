"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, ArrowRight, ShieldCheck } from "lucide-react";
import { useAuth } from "@/lib/store/auth-context";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) return;

    setLoading(true);
    setError("");

    const res = await login(email, password);
    setLoading(false);

    if (res.success) {
      router.push("/account");
    } else {
      setError(res.message || "Invalid email or password");
    }
  };

  const handleAdminFill = () => {
    setEmail("admin@district19.in");
    setPassword("district19admin");
  };

  const handleCustomerFill = () => {
    setEmail("girims2001@gmail.com");
    setPassword("district19pass");
  };

  return (
    <div className="min-h-[75vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-[#0E0E0E] border border-[#222222] p-8 space-y-6 animate-fade-in shadow-2xl">
        <div className="text-center space-y-3">
          <div className="relative w-16 h-16 rounded-full overflow-hidden border border-neutral-700 mx-auto">
            <Image
              src="/images/logo.png"
              alt="District19 Logo"
              fill
              priority
              className="object-cover"
              sizes="64px"
            />
          </div>
          <span className="text-[10px] font-mono font-bold tracking-widest text-neutral-400 uppercase block">
            District Portal
          </span>
          <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white">
            MEMBER LOGIN
          </h1>
          <p className="text-xs text-neutral-400">
            Sign in to track orders, access vault drops and manage addresses.
          </p>
        </div>

        {error && (
          <div className="p-3 bg-red-950/60 border border-red-800 text-red-400 text-xs font-mono">
            {error}
          </div>
        )}

        {/* Quick Demo Credentials Autofill */}
        <div className="p-3 bg-[#161616] border border-[#262626] space-y-1.5 text-xs font-mono">
          <span className="text-[10px] uppercase text-neutral-400 font-bold block">
            ⚡ Quick Demo Logins:
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleAdminFill}
              className="px-2.5 py-1 bg-[#222] hover:bg-white hover:text-black text-amber-400 text-[10px] font-bold uppercase transition-colors"
            >
              Admin Demo
            </button>
            <button
              type="button"
              onClick={handleCustomerFill}
              className="px-2.5 py-1 bg-[#222] hover:bg-white hover:text-black text-neutral-300 text-[10px] font-bold uppercase transition-colors"
            >
              Customer Demo
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Email Address"
            type="email"
            placeholder="your@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <div className="space-y-1.5">
            <div className="flex justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-neutral-300">
                Password
              </label>
              <Link
                href="/forgot-password"
                className="text-[11px] font-mono text-neutral-500 hover:text-white underline"
              >
                Forgot?
              </Link>
            </div>
            <Input
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            isLoading={loading}
            className="w-full flex items-center justify-center gap-2 text-xs tracking-widest mt-2"
          >
            <span>SIGN IN</span>
            <ArrowRight className="w-4 h-4" />
          </Button>
        </form>

        <div className="text-center pt-4 border-t border-[#222] text-xs text-neutral-400">
          <span>Don&apos;t have an account? </span>
          <Link href="/signup" className="text-white font-bold uppercase underline">
            Create Account
          </Link>
        </div>
      </div>
    </div>
  );
}
