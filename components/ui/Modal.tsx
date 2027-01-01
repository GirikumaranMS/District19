"use client";

import React, { useEffect } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  maxWidth?: "sm" | "md" | "lg" | "xl" | "2xl" | "3xl" | "4xl";
}

export function Modal({ isOpen, onClose, title, children, maxWidth = "md" }: ModalProps) {
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const maxWidthClasses = {
    sm: "max-w-sm",
    md: "max-w-md",
    lg: "max-w-lg",
    xl: "max-w-xl",
    "2xl": "max-w-2xl",
    "3xl": "max-w-3xl",
    "4xl": "max-w-4xl",
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* Modal Container */}
      <div
        className={cn(
          "relative w-full bg-[var(--admin-surface,#121212)] border border-[var(--admin-border,#2A2A2A)] text-[var(--admin-text,#F5F5F5)] rounded-[12px] shadow-2xl p-6 z-10 max-h-[90vh] overflow-y-auto animate-fade-in",
          maxWidthClasses[maxWidth]
        )}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-[var(--admin-border,#2A2A2A)] mb-6">
          {title && (
            <h3 className="text-base font-semibold tracking-tight text-[var(--admin-text,#F5F5F5)]">
              {title}
            </h3>
          )}
          <button
            onClick={onClose}
            className="p-2 rounded-[8px] text-[var(--admin-text-muted,#A3A3A3)] hover:text-[var(--admin-text,#F5F5F5)] hover:bg-[var(--admin-surface-2,#1A1A1A)] transition-colors ml-auto"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div>{children}</div>
      </div>
    </div>
  );
}
