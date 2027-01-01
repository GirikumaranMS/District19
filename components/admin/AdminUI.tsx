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
      className={`rounded-[12px] bg-[var(--admin-surface)] border border-[var(--admin-border)] ${className}`}
    >
      {(title || actions) && (
        <div className="px-6 py-4 border-b border-[var(--admin-border)] flex flex-wrap items-center justify-between gap-3">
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
      <div className={noPadding ? "" : "p-6"}>{children}</div>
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
    <div className="rounded-[12px] bg-[var(--admin-surface)] border border-[var(--admin-border)] p-6 space-y-1.5">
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
    sm: "h-11 px-4 text-xs",
    md: "h-11 px-5 text-sm",
  };
  const variants: Record<AdminButtonVariant, string> = {
    primary:
      "bg-[var(--admin-accent)] hover:bg-[var(--admin-accent-hover)] text-[var(--admin-accent-fg)] border border-transparent font-semibold",
    secondary:
      "bg-[var(--admin-surface-2)] hover:bg-[var(--admin-border)] text-[var(--admin-text)] border border-[var(--admin-border)] font-medium",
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
      className={`inline-flex items-center justify-center gap-1.5 rounded-[8px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--admin-accent)] disabled:opacity-50 disabled:cursor-not-allowed ${sizes[size]} ${variants[variant]} ${className}`}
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
  const toneStyles: Record<NonNullable<typeof tone>, React.CSSProperties> = {
    neutral: {
      backgroundColor: "var(--admin-surface-2)",
      color: "var(--admin-text-muted)",
      borderColor: "var(--admin-border)",
    },
    success: {
      backgroundColor: "var(--admin-badge-success-bg)",
      color: "var(--admin-badge-success-text)",
      borderColor: "var(--admin-badge-success-border)",
    },
    warning: {
      backgroundColor: "var(--admin-badge-warning-bg)",
      color: "var(--admin-badge-warning-text)",
      borderColor: "var(--admin-badge-warning-border)",
    },
    danger: {
      backgroundColor: "var(--admin-badge-danger-bg)",
      color: "var(--admin-badge-danger-text)",
      borderColor: "var(--admin-badge-danger-border)",
    },
    info: {
      backgroundColor: "var(--admin-accent-soft)",
      color: "var(--admin-accent-text)",
      borderColor: "var(--admin-border)",
    },
  };
  return (
    <span
      style={toneStyles[tone]}
      className="inline-flex items-center px-2.5 py-0.5 rounded-[6px] border text-xs font-medium"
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
  "w-full h-11 px-3.5 rounded-[8px] border border-[var(--admin-border)] bg-[var(--admin-surface-2)] text-sm text-[var(--admin-text)] placeholder:text-[var(--admin-text-subtle)] focus:outline-none focus:ring-2 focus:ring-[var(--admin-accent)]";

export const adminSelectClass =
  "w-full h-11 px-3.5 rounded-[8px] border border-[var(--admin-border)] bg-[var(--admin-surface-2)] text-sm text-[var(--admin-text)] focus:outline-none focus:ring-2 focus:ring-[var(--admin-accent)]";

export const adminTextareaClass =
  "w-full px-3.5 py-3 rounded-[8px] border border-[var(--admin-border)] bg-[var(--admin-surface-2)] text-sm text-[var(--admin-text)] placeholder:text-[var(--admin-text-subtle)] focus:outline-none focus:ring-2 focus:ring-[var(--admin-accent)]";

export const adminThClass =
  "px-4 py-3 text-left text-xs font-medium text-[var(--admin-text-muted)] border-b border-[var(--admin-border)]";

export const adminTdClass =
  "px-4 py-3 text-sm text-[var(--admin-text)] border-b border-[var(--admin-border)]";
