"use client";

import React, { useId, useState } from "react";
import Image from "next/image";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Lock, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import siteConfig from "@/config/site";

export interface AuthCardProps {
  badgeLabel: string;
  title: React.ReactNode;
  subtitle: string;
  error?: string;
  success?: string;
  footerSlot?: React.ReactNode;
  bottomNote?: string;
  className?: string;
  children: React.ReactNode;
}

export function AuthCard({
  badgeLabel,
  title,
  subtitle,
  error,
  success,
  footerSlot,
  bottomNote = "Encrypted 256-bit HTTPS session. Never share your credentials.",
  className,
  children,
}: AuthCardProps) {
  return (
    <div
      className={cn(
        "w-full max-w-[440px] bg-[#0F0F0F] border border-white/15 rounded-[8px] p-6 sm:p-8 space-y-6 shadow-2xl relative z-10 font-sans selection:bg-amber-400 selection:text-black",
        className
      )}
    >
      {/* Shared Brand Header */}
      <div className="text-center space-y-3">
        <div className="relative w-14 h-14 rounded-full overflow-hidden border border-amber-400/50 bg-[#141414] mx-auto shadow-lg shadow-amber-500/10">
          <Image
            src={siteConfig.branding.logoPng}
            alt="District19 emblem"
            fill
            priority
            className="object-cover"
            sizes="56px"
          />
        </div>

        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-[4px] bg-amber-400/10 border border-amber-400/35 text-amber-400 text-[11px] font-mono font-semibold tracking-widest uppercase">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>{badgeLabel}</span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-[#F5F5F5] leading-none">
          {title}
        </h1>
        <p className="text-xs sm:text-sm text-[#A3A3A3] leading-relaxed">{subtitle}</p>
      </div>

      {/* Aria-live Feedback Regions */}
      {success && (
        <div
          role="status"
          aria-live="polite"
          className="p-3 rounded-[4px] bg-emerald-950/60 border border-emerald-700/80 text-emerald-200 text-xs font-sans flex items-start gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{success}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          aria-live="assertive"
          className="p-3 rounded-[4px] bg-red-950/70 border border-red-800 text-red-200 text-xs font-sans flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Main Content */}
      <div>{children}</div>

      {/* Optional Footer Action Slot */}
      {footerSlot && <div className="pt-4 border-t border-white/10">{footerSlot}</div>}

      {/* Uniform Lock Footer Note */}
      <div className="pt-2 flex items-center justify-center gap-1.5 text-[11px] text-[#A3A3A3] text-center">
        <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span>{bottomNote}</span>
      </div>
    </div>
  );
}

export interface AuthFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  rightSlot?: React.ReactNode;
}

export const AuthField = React.forwardRef<HTMLInputElement, AuthFieldProps>(
  ({ label, error, rightSlot, id, className, ...props }, ref) => {
    const generatedId = useId();
    const inputId = id || generatedId;
    const errId = `${inputId}-error`;

    return (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor={inputId}
            className="block text-xs font-semibold uppercase tracking-wider text-[#D4D4D4]"
          >
            {label}
          </label>
          {rightSlot}
        </div>
        <input
          id={inputId}
          ref={ref}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={error ? errId : undefined}
          className={cn(
            "w-full h-11 rounded-[4px] bg-[#141414] border border-white/15 px-3.5 text-sm text-[#F5F5F5] placeholder-[#737373] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus:border-amber-400 transition-colors disabled:opacity-50",
            error && "border-red-500 focus:border-red-500 focus-visible:ring-red-400",
            className
          )}
          {...props}
        />
        {error && (
          <p id={errId} className="text-xs text-red-400" role="alert">
            {error}
          </p>
        )}
      </div>
    );
  }
);
AuthField.displayName = "AuthField";

export interface PasswordFieldProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: string;
  error?: string;
  hintSlot?: React.ReactNode;
  rightSlot?: React.ReactNode;
}

export const PasswordField = React.forwardRef<HTMLInputElement, PasswordFieldProps>(
  ({ label, error, hintSlot, rightSlot, id, className, ...props }, ref) => {
    const [visible, setVisible] = useState(false);
    const generatedId = useId();
    const inputId = id || generatedId;
    const errId = `${inputId}-error`;

    return (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor={inputId}
            className="block text-xs font-semibold uppercase tracking-wider text-[#D4D4D4]"
          >
            {label}
          </label>
          {rightSlot}
        </div>
        <div className="relative">
          <input
            id={inputId}
            ref={ref}
            type={visible ? "text" : "password"}
            aria-invalid={error ? "true" : undefined}
            aria-describedby={error ? errId : undefined}
            className={cn(
              "w-full h-11 rounded-[4px] bg-[#141414] border border-white/15 pl-3.5 pr-12 text-sm text-[#F5F5F5] placeholder-[#737373] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus:border-amber-400 transition-colors disabled:opacity-50",
              error && "border-red-500 focus:border-red-500 focus-visible:ring-red-400",
              className
            )}
            {...props}
          />
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? "Hide password" : "Show password"}
            aria-pressed={visible}
            className="absolute right-0 top-0 h-11 w-11 inline-flex items-center justify-center text-[#A3A3A3] hover:text-[#F5F5F5] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-[4px] transition-colors"
          >
            {visible ? (
              <EyeOff className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Eye className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>
        </div>
        {hintSlot}
        {error && (
          <p id={errId} className="text-xs text-red-400" role="alert">
            {error}
          </p>
        )}
      </div>
    );
  }
);
PasswordField.displayName = "PasswordField";

export interface AuthSubmitButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  isLoading?: boolean;
}

export function AuthSubmitButton({
  children,
  className,
  isLoading,
  disabled,
  type = "submit",
  ...props
}: AuthSubmitButtonProps) {
  return (
    <Button
      type={type}
      variant="primary"
      size="lg"
      isLoading={isLoading}
      disabled={disabled || isLoading}
      className={cn("w-full h-12 font-bold tracking-[0.08em]", className)}
      {...props}
    >
      {children}
    </Button>
  );
}

export interface SocialButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  provider: "google" | "facebook";
  isLoading?: boolean;
}

export function SocialButton({
  provider,
  isLoading,
  disabled,
  className,
  type = "button",
  ...props
}: SocialButtonProps) {
  const isGoogle = provider === "google";

  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      className={cn(
        "w-full h-11 px-4 rounded-[4px] font-sans text-sm font-semibold inline-flex items-center justify-center gap-3 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0F0F0F] disabled:opacity-60 disabled:cursor-not-allowed active:scale-[0.99]",
        isGoogle
          ? "bg-white text-[#1F1F1F] border border-[#DADCE0] hover:bg-[#F7F8F8]"
          : "bg-[#1877F2] text-white border border-[#1877F2] hover:bg-[#166FE5]",
        className
      )}
      {...props}
    >
      {isLoading ? (
        <svg
          className="animate-spin h-4 w-4 text-current"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
          />
        </svg>
      ) : isGoogle ? (
        <svg className="w-[18px] h-[18px] shrink-0" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
          />
          <path
            fill="#FBBC05"
            d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29a11.996 11.996 0 0 0 0 10.76l3.99-3.14z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
          />
        </svg>
      ) : (
        <svg className="w-[18px] h-[18px] shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.41c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z" />
        </svg>
      )}
      <span>
        {isLoading
          ? isGoogle
            ? "Connecting to Google..."
            : "Connecting to Facebook..."
          : isGoogle
            ? "Continue with Google"
            : "Continue with Facebook"}
      </span>
    </button>
  );
}
