"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, ArrowRight, ShieldCheck, KeyRound, Eye, EyeOff, Sparkles, ExternalLink } from "lucide-react";
import { useAuth } from "@/lib/store/auth-context";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export default function AdminLoginPage() {
  const router = useRouter();
  const { login } = useAuth();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || !password.trim()) {
      setError("Please enter your admin credentials.");
      return;
    }

    setLoading(true);
    setError("");

    const res = await login(identifier, password);
    setLoading(false);

    if (res.success) {
      if (res.user?.role === "ADMIN" || res.user?.role === "SUPER_ADMIN") {
        router.push("/admin");
      } else {
        setError("Access denied: You do not possess administrator privileges.");
      }
    } else {
      setError(res.message || "Invalid admin credentials. Please verify your login details.");
    }
  };

  const handleQuickFill = (email: string) => {
    setIdentifier(email);
    setPassword("district19admin");
    setError("");
  };

  return (
    <div className="min-h-screen bg-[#070707] text-white flex flex-col items-center justify-center p-4 relative overflow-hidden font-sans selection:bg-amber-500 selection:text-black">
      {/* Background glow effects */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[550px] h-[550px] bg-amber-500/5 rounded-full blur-[130px] pointer-events-none" />
      <div className="absolute bottom-10 right-10 w-[300px] h-[300px] bg-purple-500/5 rounded-full blur-[100px] pointer-events-none" />

      <div className="w-full max-w-md bg-[#0F0F0F] border border-[#222222] p-8 sm:p-10 space-y-7 shadow-2xl relative z-10 rounded-sm">
        {/* Brand Header */}
        <div className="text-center space-y-3">
          <div className="relative w-16 h-16 rounded-full overflow-hidden border border-amber-500/40 mx-auto shadow-lg shadow-amber-500/10">
            <Image
              src="/images/logo.png"
              alt="District19 Logo"
              fill
              priority
              className="object-cover"
              sizes="64px"
            />
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-500/10 border border-amber-500/30 text-amber-400 text-[10px] font-mono font-bold tracking-widest uppercase">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>ADMIN SECURE ACCESS PORTAL</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white">
            DISTRICT<span className="text-amber-500">19</span> CONTROL
          </h1>
          <p className="text-xs text-neutral-400 font-mono">
            Authorized personnel only. Sessions are monitored and encrypted.
          </p>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="p-3.5 bg-red-950/70 border border-red-800 text-red-400 text-xs font-mono flex items-start gap-2 animate-fade-in">
            <span className="font-bold flex-shrink-0">⚠️ ERROR:</span>
            <span>{error}</span>
          </div>
        )}

        {/* Quick Demo Autofill Helpers */}
        <div className="p-3.5 bg-[#161616] border border-[#262626] space-y-2 text-xs font-mono rounded-sm">
          <div className="flex items-center justify-between text-[10px] uppercase font-bold text-neutral-400">
            <span>⚡ Authorized Admin Credentials:</span>
            <span className="text-amber-400 font-semibold">Ready to Use</span>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              onClick={() => handleQuickFill("admin@district19.in")}
              className="flex-1 px-2.5 py-1.5 bg-[#222] hover:bg-amber-400 hover:text-black text-amber-300 text-[10px] font-bold uppercase transition-all border border-amber-400/20 text-center rounded-sm"
            >
              Autofill: admin@district19.in
            </button>
          </div>
          <p className="text-[10px] text-neutral-500 pt-0.5">
            Default Password: <span className="text-white font-bold select-all">district19admin</span> (or username: <span className="text-white font-bold select-all">admin</span>)
          </p>
        </div>

        {/* Sign In Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-neutral-300">
              Admin Email or Username
            </label>
            <Input
              type="text"
              placeholder="admin@district19.in or admin"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              required
              className="bg-[#141414] border-[#2c2c2c] text-white focus:border-amber-400 font-mono text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between items-center">
              <label className="text-xs font-bold uppercase tracking-wider text-neutral-300">
                Password
              </label>
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="text-[11px] font-mono text-neutral-400 hover:text-white flex items-center gap-1"
              >
                {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{showPassword ? "Hide" : "Show"}</span>
              </button>
            </div>
            <Input
              type={showPassword ? "text" : "password"}
              placeholder="••••••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="bg-[#141414] border-[#2c2c2c] text-white focus:border-amber-400 font-mono text-xs"
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            isLoading={loading}
            className="w-full flex items-center justify-center gap-2 text-xs tracking-widest mt-3 bg-amber-500 hover:bg-amber-400 text-black font-extrabold uppercase py-3.5"
          >
            <span>SIGN IN TO CONTROL PANEL</span>
            <ArrowRight className="w-4 h-4" />
          </Button>
        </form>

        {/* Bottom Actions */}
        <div className="pt-4 border-t border-[#222] flex items-center justify-between text-xs font-mono text-neutral-500">
          <Link
            href={process.env.NEXT_PUBLIC_APP_URL || "/"}
            className="hover:text-white transition-colors flex items-center gap-1.5"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>View Public Storefront</span>
          </Link>
          <span className="text-[10px] text-neutral-600">v1.0.0 • 2026</span>
        </div>
      </div>
    </div>
  );
}
