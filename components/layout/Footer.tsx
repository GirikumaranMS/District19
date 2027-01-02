"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import siteConfig, { getWhatsAppLink } from "@/config/site";
import { InstagramDmLink } from "@/components/ui/InstagramDmProvider";

export function Footer() {
  const [liveConfig, setLiveConfig] = useState({
    email: siteConfig.contact.email,
    whatsappNumber: siteConfig.contact.whatsappNumber,
    whatsappClean: siteConfig.contact.whatsappClean,
    instagram: siteConfig.social.instagram,
    facebook: siteConfig.social.facebook,
    youtube: siteConfig.social.youtube,
  });

  const [emailInput, setEmailInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [subscribeFeedback, setSubscribeFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  useEffect(() => {
    fetch("/api/settings")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data?.settings) return;
        const s = data.settings;
        const phoneRaw = String(s.whatsappNumber || s.supportPhone || "").trim();
        const digits = phoneRaw.replace(/[^0-9]/g, "");
        setLiveConfig((prev) => ({
          ...prev,
          email: (s.supportEmail || prev.email).trim(),
          whatsappNumber: phoneRaw || prev.whatsappNumber,
          whatsappClean: digits || prev.whatsappClean,
        }));
      })
      .catch(() => {});
  }, []);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubscribeFeedback(null);
    const trimmed = emailInput.trim();
    if (!trimmed) {
      setSubscribeFeedback({ type: "err", text: "Please enter your email address." });
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-district19-client": "web",
        },
        body: JSON.stringify({ email: trimmed }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setEmailInput("");
        setSubscribeFeedback({
          type: "ok",
          text: data.message || "You're on the list for new drops.",
        });
      } else {
        setSubscribeFeedback({
          type: "err",
          text: data.message || "Could not subscribe right now.",
        });
      }
    } catch {
      setSubscribeFeedback({
        type: "err",
        text: "Network error. Please try again.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="bg-[#0A0A0A] border-t border-[#262626] text-neutral-300 font-sans">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* 4 Navigation Columns */}
        <div className="py-12 grid grid-cols-2 md:grid-cols-4 gap-8">
          {/* Column 1: Before you order */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-white">Before you order</h3>
            <ul className="space-y-2.5 text-sm text-neutral-400">
              <li>
                <Link href="/shipping-policy" className="hover:text-white transition-colors">
                  Delivery
                </Link>
              </li>
              <li>
                <Link href="/size-guide" className="hover:text-white transition-colors">
                  Size guide
                </Link>
              </li>
              <li>
                <Link href="/shop" className="hover:text-white transition-colors">
                  All tees
                </Link>
              </li>
              <li>
                <Link href="/customize" className="hover:text-white transition-colors">
                  Custom studio
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 2: After you order */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-white">After you order</h3>
            <ul className="space-y-2.5 text-sm text-neutral-400">
              <li>
                <Link href="/track-order" className="hover:text-white transition-colors">
                  Track your order
                </Link>
              </li>
              <li>
                <Link href="/returns-refunds" className="hover:text-white transition-colors">
                  Refunds and replacements
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-white transition-colors">
                  Write to us
                </Link>
              </li>
              <li>
                <a
                  href={getWhatsAppLink("Hi District19, I need help with an order.", liveConfig.whatsappClean)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors"
                >
                  WhatsApp {liveConfig.whatsappNumber}
                </a>
              </li>
            </ul>
          </div>

          {/* Column 3: About District19 */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-white">About District19</h3>
            <ul className="space-y-2.5 text-sm text-neutral-400">
              <li>
                <Link href="/about" className="hover:text-white transition-colors">
                  Our story
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-white transition-colors">
                  Terms of service
                </Link>
              </li>
              <li>
                <Link href="/privacy-policy" className="hover:text-white transition-colors">
                  Privacy
                </Link>
              </li>
              <li>
                <Link href="/feedback" className="hover:text-white transition-colors">
                  Customer feedback
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Follow District19 */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-white">Follow District19</h3>
            <ul className="space-y-2.5 text-sm text-neutral-400">
              <li>
                <a
                  href={liveConfig.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors"
                >
                  Instagram ({siteConfig.social.instagramHandle})
                </a>
              </li>
              <li>
                <InstagramDmLink
                  className="hover:text-white transition-colors text-left"
                >
                  Instagram DM
                </InstagramDmLink>
              </li>
              {liveConfig.facebook && (
                <li>
                  <a
                    href={liveConfig.facebook}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-white transition-colors"
                  >
                    Facebook
                  </a>
                </li>
              )}
              {liveConfig.youtube && (
                <li>
                  <a
                    href={liveConfig.youtube}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-white transition-colors"
                  >
                    YouTube
                  </a>
                </li>
              )}
              <li>
                <Link
                  href="/feedback"
                  className="inline-flex items-center px-3.5 py-1.5 rounded-full bg-amber-400 hover:bg-amber-300 text-[#0A0A0A] text-xs font-semibold transition-colors"
                >
                  Leave feedback
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Contact + Cashfree Trust Row */}
        <div className="py-5 border-t border-[#262626] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-neutral-400">
          <div>
            <span>District19 · </span>
            <a
              href={`mailto:${liveConfig.email}`}
              className="hover:text-white transition-colors"
            >
              {liveConfig.email}
            </a>
          </div>
          <div className="text-neutral-300">
            Secure payment through Cashfree · UPI · Visa · Mastercard · RuPay
          </div>
        </div>

        {/* Newsletter Bar */}
        <div className="py-8 border-t border-[#262626] flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div>
            <h4 className="text-base font-semibold text-white">New drops first</h4>
            <p className="text-xs text-neutral-400 mt-1">
              Join the list for new designs.
            </p>
          </div>

          <form onSubmit={handleJoin} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full md:w-auto">
            <label htmlFor="footer-newsletter-email" className="sr-only">
              Email address
            </label>
            <input
              id="footer-newsletter-email"
              type="email"
              placeholder="Email address"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              className="h-11 w-full sm:w-80 rounded-full border border-transparent bg-white px-4 text-sm text-neutral-900 placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-amber-400"
              required
            />
            <button
              type="submit"
              disabled={submitting}
              className="h-11 px-6 rounded-full bg-amber-400 hover:bg-amber-300 text-[#0A0A0A] text-sm font-semibold transition-colors disabled:opacity-50 shrink-0"
            >
              {submitting ? "Joining..." : "Join"}
            </button>
          </form>
        </div>

        {subscribeFeedback && (
          <div
            role="status"
            className={`pb-4 text-xs ${
              subscribeFeedback.type === "ok" ? "text-emerald-400" : "text-red-400"
            }`}
          >
            {subscribeFeedback.text}
          </div>
        )}

        {/* Bottom Copyright + Terms */}
        <div className="py-5 border-t border-[#262626] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-neutral-400">
          <span>© {new Date().getFullYear()} District19</span>
          <div className="flex items-center gap-5">
            <Link href="/terms" className="hover:text-white transition-colors">
              Terms and policies
            </Link>
            <Link href="/privacy-policy" className="hover:text-white transition-colors">
              Privacy policy
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
