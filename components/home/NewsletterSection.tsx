"use client";

import React, { useState } from "react";
import { ArrowRight, Check, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";

export function NewsletterSection() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [message, setMessage] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;

    setLoading(true);
    setMessage("");

    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      const data = await res.json();
      if (res.ok) {
        setSubmitted(true);
        setMessage(data.message || "Welcome to District19. Check your inbox for WELCOME10 code!");
      } else {
        setMessage(data.message || "Failed to subscribe. Please try again.");
      }
    } catch {
      setMessage("An error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="py-20 sm:py-28 bg-[#101010] border-t border-[#1C1C1C] relative overflow-hidden">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center space-y-6">
        <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#181818] border border-[#262626] text-[10px] font-mono font-bold tracking-widest text-neutral-400 uppercase">
          <Sparkles className="w-3 h-3 text-amber-400" />
          <span>Priority Access Vault</span>
        </div>

        <h2 className="text-3xl sm:text-5xl font-black uppercase tracking-tight text-white">
          JOIN THE DISTRICT.
        </h2>

        <p className="max-w-xl mx-auto text-sm text-neutral-400 leading-relaxed font-sans">
          Get first priority access to limited batch drops, private vault releases, and 10% off your first order with code <strong className="text-white">WELCOME10</strong>.
        </p>

        {submitted ? (
          <div className="max-w-md mx-auto p-4 bg-emerald-950/60 border border-emerald-800 text-emerald-400 flex items-center justify-center gap-2 text-xs font-mono font-bold uppercase tracking-wider animate-fade-in">
            <Check className="w-4 h-4" />
            <span>{message}</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="max-w-md mx-auto space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="email"
                required
                placeholder="ENTER YOUR EMAIL..."
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="flex-1 bg-[#161616] border border-[#2a2a2a] px-4 py-3.5 text-xs text-white uppercase tracking-wider placeholder-neutral-500 focus:outline-none focus:border-white transition-colors"
              />
              <Button
                type="submit"
                variant="primary"
                size="md"
                isLoading={loading}
                className="px-8 text-xs tracking-widest flex items-center justify-center gap-2"
              >
                <span>JOIN</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
            {message && <p className="text-xs text-red-400">{message}</p>}
            <p className="text-[11px] text-neutral-500 font-mono">
              By joining, you agree to our Privacy Policy. No spam, strictly drops.
            </p>
          </form>
        )}
      </div>
    </section>
  );
}
