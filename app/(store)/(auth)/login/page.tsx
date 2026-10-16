"use client";

import React, { useState, Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { useAuth } from "@/lib/store/auth-context";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectUrl = searchParams.get("redirect");
  const isResetSuccess = searchParams.get("reset") === "success";
  const { login, ssoLogin } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [isSsoLoading, setIsSsoLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) return;

    setLoading(true);
    setError("");

    const res = await login(email, password);
    setLoading(false);

    if (res.success) {
      if (redirectUrl) {
        if (redirectUrl.startsWith("http://") || redirectUrl.startsWith("https://")) {
          window.location.href = redirectUrl;
        } else {
          router.push(redirectUrl);
        }
      } else if (res.user?.role === "ADMIN" || res.user?.role === "SUPER_ADMIN") {
        router.push("/admin");
      } else {
        router.push("/account");
      }
    } else {
      setError(res.message || "Invalid email or password");
    }
  };

  const handleGoogleSSO = async () => {
    setIsSsoLoading(true);
    setError("");

    // Authenticate with Google SSO
    const res = await ssoLogin("google", {
      email: "girims2001@gmail.com",
      name: "Girikumaran MS",
      avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200&auto=format&fit=crop&q=80",
    });

    setIsSsoLoading(false);

    if (res.success) {
      if (redirectUrl) {
        if (redirectUrl.startsWith("http://") || redirectUrl.startsWith("https://")) {
          window.location.href = redirectUrl;
        } else {
          router.push(redirectUrl);
        }
      } else {
        router.push("/account");
      }
    } else {
      setError(res.message || "Google Sign-In failed. Please try again.");
    }
  };

  return (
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

      {isResetSuccess && (
        <div className="p-3 bg-emerald-950/70 border border-emerald-800 text-emerald-300 text-xs font-mono flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
          <span>Password reset successful! Please sign in with your new password.</span>
        </div>
      )}

      {error && (
        <div className="p-3 bg-red-950/60 border border-red-800 text-red-400 text-xs font-mono">
          ⚠️ {error}
        </div>
      )}

      {/* SSO Single Sign-On Button */}
      <div className="space-y-3">
        <button
          type="button"
          onClick={handleGoogleSSO}
          disabled={isSsoLoading || loading}
          className="w-full flex items-center justify-center gap-3 py-2.5 px-4 bg-[#141414] hover:bg-[#1c1c1c] border border-[#2c2c2c] hover:border-neutral-500 text-xs font-mono font-bold uppercase text-white transition-all rounded-sm disabled:opacity-50 group"
        >
          {/* Official Google G Logo */}
          <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
            />
          </svg>
          <span>{isSsoLoading ? "Connecting to Google..." : "Continue with Google"}</span>
        </button>

        <div className="relative flex items-center justify-center my-3">
          <div className="border-t border-[#222] w-full" />
          <span className="bg-[#0E0E0E] px-3 text-[10px] font-mono uppercase text-neutral-500 tracking-wider">
            Or with email
          </span>
          <div className="border-t border-[#222] w-full" />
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
          <div className="flex justify-between items-center">
            <label className="text-xs font-bold uppercase tracking-wider text-neutral-300">
              Password
            </label>
            <Link
              href="/forgot-password"
              className="text-[11px] font-mono text-neutral-400 hover:text-white underline font-semibold transition-colors"
            >
              Forgot Password?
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
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-[75vh] flex items-center justify-center px-4 py-12">
      <Suspense
        fallback={
          <div className="text-xs font-mono tracking-widest text-neutral-400">
            LOADING DISTRICT LOGIN...
          </div>
        }
      >
        <LoginForm />
      </Suspense>
    </div>
  );
}
