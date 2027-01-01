"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, AlertTriangle, Loader2 } from "lucide-react";

export default function UnsubscribePage() {
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState("Updating your email preferences...");
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const token = sp.get("token");
    if (!token) {
      setStatus("error");
      setMessage("This unsubscribe link is incomplete or invalid.");
      return;
    }

    fetch(`/api/newsletter/unsubscribe?token=${encodeURIComponent(token)}`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setStatus("error");
          setMessage(data.message || "Could not verify this unsubscribe link.");
          return;
        }
        setStatus("success");
        setEmail(data.email || null);
        setMessage(data.message || "You have been unsubscribed from District19 New Arrivals emails.");
      })
      .catch(() => {
        setStatus("error");
        setMessage("Network error updating your preferences. Please try again.");
      });
  }, []);

  return (
    <div className="min-h-[65vh] flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-md rounded-xl border border-[#262626] bg-[#111111] p-8 text-center space-y-5">
        <div className="text-lg font-black uppercase tracking-wider">
          <span className="text-white">DISTRICT</span>
          <span className="text-amber-400">19</span>
        </div>

        <div className="h-[2px] bg-amber-400 w-full" />

        {status === "loading" && (
          <div className="flex flex-col items-center gap-3 py-4 text-neutral-300">
            <Loader2 className="w-7 h-7 animate-spin text-amber-400" />
            <p className="text-sm">{message}</p>
          </div>
        )}

        {status === "success" && (
          <div className="flex flex-col items-center gap-3 py-2">
            <CheckCircle2 className="w-9 h-9 text-emerald-400" />
            <h1 className="text-xl font-bold text-white">You&apos;re unsubscribed</h1>
            <p className="text-sm text-neutral-300 leading-relaxed">{message}</p>
            {email && (
              <p className="text-xs text-neutral-400">
                Preferences updated for <span className="text-white font-medium">{email}</span>. You will still receive important order and security emails.
              </p>
            )}
          </div>
        )}

        {status === "error" && (
          <div className="flex flex-col items-center gap-3 py-2">
            <AlertTriangle className="w-9 h-9 text-red-400" />
            <h1 className="text-xl font-bold text-white">Unsubscribe link invalid</h1>
            <p className="text-sm text-neutral-300">{message}</p>
          </div>
        )}

        <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            href="/shop"
            className="inline-flex items-center justify-center rounded-lg bg-amber-400 px-5 py-2.5 text-sm font-bold text-black hover:bg-amber-300 transition-colors"
          >
            Continue shopping
          </Link>
          <Link
            href="/contact"
            className="inline-flex items-center justify-center rounded-lg border border-[#2A2A2A] bg-[#1A1A1A] px-5 py-2.5 text-sm font-medium text-neutral-200 hover:bg-[#222222] transition-colors"
          >
            Contact support
          </Link>
        </div>
      </div>
    </div>
  );
}
