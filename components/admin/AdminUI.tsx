"use client";

import React from "react";
import { Loader2 } from "lucide-react";

export function AdminPageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 pb-2">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-[var(--admin-text)]">
          {title}
        </h1>
        {subtitle && (
          <p className="text-sm text-[var(--admin-text-muted)]">{subtitle}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

export function AdminCard({
  title,
  subtitle,
  actions,
  children,
  className = "",
  noPadding = false,
}: {
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  noPadding?: boolean;
}) {
  return (
    <section
      className={`rounded-xl bg-[var(--admin-surface)] border border-[var(--admin-border)] ${className}`}
    >
      {(title || actions) && (
        <div className="px-5 py-4 border-b border-[var(--admin-border)] flex flex-wrap items-center justify-between gap-3">
          <div>
            {title && (
              <h2 className="text-sm font-semibold text-[var(--admin-text)]">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="text-xs text-[var(--admin-text-muted)] mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={noPadding ? "" : "p-5"}>{children}</div>
    </section>
  );
}

export function AdminStatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    <div className="rounded-xl bg-[var(--admin-surface)] border border-[var(--admin-border)] p-5 space-y-1.5">
      <div className="text-xs font-medium text-[var(--admin-text-muted)]">{label}</div>
      <div className="text-2xl font-bold tracking-tight text-[var(--admin-text)] tabular-nums">
        {value}
      </div>
      {hint && <div className="text-xs text-[var(--admin-text-subtle)]">{hint}</div>}
    </div>
  );
}

type AdminButtonVariant = "primary" | "secondary" | "ghost" | "danger";

export function AdminButton({
  variant = "primary",
  size = "md",
  isLoading = false,
  className = "",
  children,
  disabled,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: AdminButtonVariant;
  size?: "sm" | "md";
  isLoading?: boolean;
}) {
  const sizes = {
    sm: "h-8 px-3 text-xs",
    md: "h-9 px-4 text-sm",
  };
  const variants: Record<AdminButtonVariant, string> = {
    primary:
      "bg-[var(--admin-accent)] hover:bg-[var(--admin-accent-hover)] text-[var(--admin-accent-fg)] border border-transparent font-semibold",
    secondary:
      "bg-[var(--admin-surface)] hover:bg-[var(--admin-surface-2)] text-[var(--admin-text)] border border-[var(--admin-border)] font-medium",
    ghost:
      "bg-transparent hover:bg-[var(--admin-surface-2)] text-[var(--admin-text-muted)] hover:text-[var(--admin-text)] border border-transparent font-medium",
    danger:
      "bg-red-600 hover:bg-red-700 text-white border border-transparent font-medium",
  };

  return (
    <button
      {...props}
      data-keep-white={variant === "danger" ? "true" : undefined}
      disabled={disabled || isLoading}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--admin-accent)] disabled:opacity-50 disabled:cursor-not-allowed ${sizes[size]} ${variants[variant]} ${className}`}
    >
      {isLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
      {children}
    </button>
  );
}

export function AdminBadge({
  tone = "neutral",
  children,
}: {
  tone?: "neutral" | "success" | "warning" | "danger" | "info";
  children: React.ReactNode;
}) {
  const tones = {
    neutral: "bg-[var(--admin-surface-2)] text-[var(--admin-text-muted)] border-[var(--admin-border)]",
    success: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
    warning: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30",
    danger: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/30",
    info: "bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)] border-[var(--admin-accent)]/25",
  };
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md border text-xs font-medium ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

export function AdminField({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-medium text-[var(--admin-text-muted)]">
        {label}
      </label>
      {children}
      {hint && <p className="text-xs text-[var(--admin-text-subtle)]">{hint}</p>}
    </div>
  );
}

export const adminInputClass =
  "w-full h-10 px-3 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] text-sm text-[var(--admin-text)] placeholder:text-[var(--admin-text-subtle)] focus:outline-none focus:ring-2 focus:ring-[var(--admin-accent)]";

export const adminSelectClass =
  "w-full h-10 px-3 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] text-sm text-[var(--admin-text)] focus:outline-none focus:ring-2 focus:ring-[var(--admin-accent)]";

export const adminTextareaClass =
  "w-full px-3 py-2.5 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] text-sm text-[var(--admin-text)] placeholder:text-[var(--admin-text-subtle)] focus:outline-none focus:ring-2 focus:ring-[var(--admin-accent)]";

export const adminThClass =
  "px-4 py-3 text-left text-xs font-medium text-[var(--admin-text-muted)] border-b border-[var(--admin-border)]";

export const adminTdClass =
  "px-4 py-3 text-sm text-[var(--admin-text)] border-b border-[var(--admin-border)]";
