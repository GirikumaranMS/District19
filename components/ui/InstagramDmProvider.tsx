"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { Check, Copy, ExternalLink, X } from "lucide-react";
import { getInstagramDmLink, INSTAGRAM_DM_MESSAGE } from "@/config/site";
import { InstagramGlyph } from "@/components/ui/BrandSocialGlyphs";

type CopyStatus = "pending" | "copied" | "failed";

interface InstagramDmContextValue {
  openInstagramDm: (handleOverride?: string) => Promise<void>;
}

const InstagramDmContext = createContext<InstagramDmContextValue | null>(null);

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback
    }
  }

  if (typeof document === "undefined") {
    return false;
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.top = "-9999px";
    textarea.style.left = "-9999px";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function InstagramDmProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [copyStatus, setCopyStatus] = useState<CopyStatus>("pending");
  const [dmUrl, setDmUrl] = useState(() => getInstagramDmLink());

  const closeModal = useCallback(() => {
    setIsOpen(false);
  }, []);

  const openInstagramDm = useCallback(async (handleOverride?: string) => {
    setDmUrl(getInstagramDmLink(handleOverride));
    const ok = await copyTextToClipboard(INSTAGRAM_DM_MESSAGE);
    setCopyStatus(ok ? "copied" : "failed");
    setIsOpen(true);
  }, []);

  const retryCopy = useCallback(async () => {
    const ok = await copyTextToClipboard(INSTAGRAM_DM_MESSAGE);
    setCopyStatus(ok ? "copied" : "failed");
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  return (
    <InstagramDmContext.Provider value={{ openInstagramDm }}>
      {children}

      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="instagram-dm-modal-title"
          className="fixed inset-0 z-[90] flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-black/80 backdrop-blur-sm"
            onClick={closeModal}
            aria-hidden="true"
          />

          <div className="relative z-10 w-full max-w-sm bg-[#111111] border border-white/15 rounded-xl p-5 sm:p-6 shadow-2xl space-y-4 text-[#F5F5F5] animate-fade-in">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 shrink-0 rounded-lg bg-gradient-to-br from-[#F9CE34] via-[#EE2A7B] to-[#6228D7] p-px flex items-center justify-center">
                  <span className="w-full h-full rounded-[7px] bg-[#141414] flex items-center justify-center">
                    <InstagramGlyph className="w-4 h-4 text-white" />
                  </span>
                </span>
                <div>
                  <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-amber-400 block">
                    INSTAGRAM DM
                  </span>
                  <h3 id="instagram-dm-modal-title" className="text-sm font-bold text-white">
                    {copyStatus === "failed" ? "Copy your enquiry message" : "Ready to send"}
                  </h3>
                </div>
              </div>

              <button
                type="button"
                onClick={closeModal}
                aria-label="Close Instagram DM dialog"
                className="min-w-[44px] min-h-[44px] -mr-2 -mt-2 inline-flex items-center justify-center text-neutral-400 hover:text-white rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {copyStatus === "failed" ? (
              <div className="space-y-2.5">
                <p className="text-xs text-neutral-300 leading-relaxed">
                  Automatic clipboard copy isn&apos;t available in this browser. Copy the message below, then paste it in our Instagram DM and tap Send.
                </p>
                <textarea
                  readOnly
                  rows={3}
                  value={INSTAGRAM_DM_MESSAGE}
                  onClick={(e) => e.currentTarget.select()}
                  aria-label="Instagram DM enquiry message"
                  className="w-full bg-[#0A0A0A] border border-white/15 rounded-lg p-3 text-xs text-white font-sans leading-relaxed focus:outline-none focus:border-amber-400 select-all"
                />
                <button
                  type="button"
                  onClick={retryCopy}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#1B1B1B] hover:bg-[#242424] border border-white/20 text-white text-xs font-bold uppercase tracking-wider rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Message</span>
                </button>
              </div>
            ) : (
              <div className="flex items-start gap-2.5 p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-lg">
                <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="text-xs sm:text-sm text-neutral-200 leading-relaxed">
                  Message copied! Paste it in our Instagram DM and tap Send.
                </p>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <a
                href={dmUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={closeModal}
                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-[#0A0A0A] text-xs font-bold uppercase tracking-wider rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <span>Open Instagram</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      )}
    </InstagramDmContext.Provider>
  );
}

export function useInstagramDm() {
  return useContext(InstagramDmContext);
}

interface InstagramDmLinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  handleOverride?: string;
}

export function InstagramDmLink({
  handleOverride,
  onClick,
  href,
  children,
  ...rest
}: InstagramDmLinkProps) {
  const ctx = useInstagramDm();
  const targetHref = href || getInstagramDmLink(handleOverride);

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented) return;
    if (ctx) {
      e.preventDefault();
      void ctx.openInstagramDm(handleOverride);
    }
  };

  return (
    <a
      {...rest}
      href={targetHref}
      target="_blank"
      rel="noopener noreferrer"
      onClick={handleClick}
    >
      {children}
    </a>
  );
}
