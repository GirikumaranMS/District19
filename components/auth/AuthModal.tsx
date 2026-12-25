"use client";

import React, { useEffect, useRef, useState } from "react";
import { Lock, ShieldCheck, X } from "lucide-react";
import type { ProtectedAction } from "@/config/auth-policy";
import { CustomerAuthForm } from "./CustomerAuthForm";
import type { UserProfile } from "@/lib/store/auth-context";

export interface AuthModalProps {
  isOpen: boolean;
  triggerAction: ProtectedAction;
  initialMode?: "login" | "register";
  onClose: (completed?: boolean) => void;
  onLogin?: (
    email: string,
    password: string,
    twoFactorCode?: string
  ) => Promise<{
    success: boolean;
    message?: string;
    user?: UserProfile;
    requires2FA?: boolean;
  }>;
  onRegister?: (
    name: string,
    email: string,
    password: string,
    phone?: string
  ) => Promise<{ success: boolean; message?: string; user?: UserProfile }>;
}

const TRIGGER_CONTEXT_MAP: Record<ProtectedAction, string> = {
  wishlist: "Sign in to save this to your wishlist",
  add_to_cart: "Sign in to add to your bag",
  open_cart: "Sign in to view your bag",
  checkout: "Sign in to complete your checkout",
  custom_studio_save: "Sign in to save your custom design",
  account: "Sign in to your District19 account",
};

export function AuthModal({
  isOpen,
  triggerAction,
  initialMode = "login",
  onClose,
}: AuthModalProps) {
  const [error, setError] = useState("");
  const [activeMode, setActiveMode] = useState(initialMode);
  const panelRef = useRef<HTMLDivElement>(null);
  const firstInputRef = useRef<HTMLInputElement>(null);
  const touchStartYRef = useRef<number | null>(null);

  useEffect(() => {
    setError("");
    setActiveMode(initialMode);
  }, [initialMode, isOpen]);

  // Autofocus first input, body scroll lock, Escape close, and Tab focus trap
  useEffect(() => {
    if (!isOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusTimer = window.setTimeout(() => {
      firstInputRef.current?.focus();
    }, 30);

    const getFocusable = () =>
      panelRef.current
        ? Array.from(
            panelRef.current.querySelectorAll<HTMLElement>(
              'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
            )
          )
        : [];

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose(false);
        return;
      }
      if (e.key === "Tab") {
        const list = getFocusable();
        if (list.length === 0) return;
        const first = list[0];
        const last = list[list.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const contextHeadline = activeMode === "register"
    ? "Create your District19 account"
    : TRIGGER_CONTEXT_MAP[triggerAction] || TRIGGER_CONTEXT_MAP.account;
  const currentReturnUrl =
    typeof window !== "undefined"
      ? `${window.location.pathname}${window.location.search}`
      : "/account";

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-sm motion-safe:animate-fade-in"
        onClick={() => onClose(false)}
        aria-hidden="true"
      />

      {/* Desktop centered modal (max 440px) / Mobile bottom sheet with drag handle */}
      <div
        ref={panelRef}
        onTouchStart={(e) => {
          touchStartYRef.current = e.touches[0]?.clientY ?? null;
        }}
        onTouchEnd={(e) => {
          if (touchStartYRef.current === null) return;
          const delta = (e.changedTouches[0]?.clientY ?? 0) - touchStartYRef.current;
          touchStartYRef.current = null;
          if (delta > 90) onClose(false);
        }}
        className="relative z-10 w-full sm:max-w-[440px] max-h-[92vh] overflow-y-auto bg-[#0F0F0F] border border-white/15 rounded-t-2xl sm:rounded-[8px] shadow-2xl p-5 sm:p-7 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-5 text-[#F5F5F5] motion-safe:animate-fade-in"
      >
        <div className="sm:hidden flex justify-center -mt-1 pb-1" aria-hidden="true">
          <div className="w-10 h-1 rounded-full bg-neutral-700" />
        </div>

        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] bg-amber-400/10 border border-amber-400/35 text-[10px] font-mono uppercase tracking-[0.12em] text-amber-400">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>DISTRICT19 MEMBER ACCESS</span>
            </div>
            <h2
              id="auth-modal-title"
              className="text-lg sm:text-xl font-black uppercase tracking-tight text-[#F5F5F5] leading-snug"
            >
              {contextHeadline}
            </h2>
            <p className="text-xs text-[#A3A3A3]">
              Track orders · Save designs · Faster checkout
            </p>
          </div>

          <button
            type="button"
            onClick={() => onClose(false)}
            aria-label="Close sign in dialog"
            className="w-11 h-11 -mr-2 -mt-2 inline-flex items-center justify-center rounded-full text-[#A3A3A3] hover:text-white hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            aria-live="assertive"
            className="p-3 rounded-[4px] bg-red-950/70 border border-red-800 text-red-200 text-xs"
          >
            {error}
          </div>
        )}

        <CustomerAuthForm
          initialTab={initialMode}
          returnUrl={currentReturnUrl}
          firstInputRef={firstInputRef}
          onTabChange={setActiveMode}
          onErrorChange={setError}
          onAuthenticated={() => onClose(true)}
        />

        <div className="pt-1 flex items-center justify-center gap-1.5 text-[11px] text-[#A3A3A3]">
          <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
          <span>Encrypted session. Cart &amp; wishlist sync automatically.</span>
        </div>
      </div>
    </div>
  );
}
