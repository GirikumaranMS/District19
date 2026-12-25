import React from "react";
import {
  ArrowRight,
  Layers,
  UploadCloud,
  Truck,
  Instagram,
} from "lucide-react";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { siteConfig, getWhatsAppLink } from "@/config/site";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { staggerDelay } from "@/lib/motion";

export function HowItWorks() {
  const steps = [
    {
      step: "01",
      title: "CHOOSE BLANK",
      subtitle: "Oversized Boxy Cuts",
      desc: "Select your oversized silhouette and heavyweight GSM cotton blank across core streetwear colorways.",
      icon: Layers,
    },
    {
      step: "02",
      title: "UPLOAD ARTWORK",
      subtitle: "High-Res PNG or Vector",
      desc: "Place custom artwork across front chest, pocket crest, full back, nape tag, or dropped sleeve.",
      icon: UploadCloud,
    },
    {
      step: "03",
      title: "PRINT & DISPATCH",
      subtitle: `${siteConfig.shipping.minDays}–${siteConfig.shipping.maxDays} Business Days Pan-India`,
      desc: "Printed to order, quality checked seam-by-seam, and dispatched directly to your door.",
      icon: Truck,
    },
  ];

  const whatsappHref = getWhatsAppLink(
    "Hi District19 team! I'm interested in custom printing / bulk streetwear orders."
  );

  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      className="py-16 sm:py-20 bg-[#0A0A0A] border-b border-white/10 scroll-mt-[calc(var(--header-h)+24px)]"
    >
      <div className="d19-container space-y-10">
        <Reveal>
          <SectionHeader
            eyebrow="THE PRODUCTION PIPELINE"
            title="HOW IT WORKS"
            titleId="how-it-works-heading"
            subtitle="From single-piece custom graphics to creator capsules, built to order with multi-point print inspection."
          />
        </Reveal>

        {/* Single Equal-Height Grid Row: Steps 01 -> 02 -> 03 + Direct Desk */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
          {steps.map((item, idx) => {
            const Icon = item.icon;
            const showConnector = idx < steps.length - 1;
            return (
              <Reveal key={item.step} delay={staggerDelay(idx)} className="relative h-full flex">
                <article className="relative w-full h-full p-6 bg-[#111111] border border-white/10 hover:border-[#FBBF24]/50 rounded-[8px] flex flex-col justify-between gap-5 transition-colors duration-200 group">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
                      <span className="text-2xl font-mono font-black text-[#FBBF24] tabular-nums">
                        {item.step}
                      </span>
                      <div className="p-2 bg-[#161616] border border-white/10 rounded-[4px] group-hover:border-[#FBBF24]/45 text-[#F5F5F5] group-hover:text-[#FBBF24] transition-colors">
                        <Icon className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <h3 className="text-sm font-bold text-[#F5F5F5] uppercase font-mono tracking-tight">
                        {item.title}
                      </h3>
                      <div className="text-[11px] font-mono text-[#FBBF24] uppercase font-semibold tracking-[0.04em]">
                        {item.subtitle}
                      </div>
                    </div>

                    <p className="text-sm text-[#A3A3A3] leading-relaxed font-sans">
                      {item.desc}
                    </p>
                  </div>
                </article>

                {/* Subtle desktop connector arrow between steps 1 -> 2 -> 3 */}
                {showConnector && (
                  <div
                    aria-hidden="true"
                    className="hidden lg:flex items-center justify-center absolute -right-5 top-10 z-10 w-4 text-[#FBBF24]/70 pointer-events-none"
                  >
                    <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
                  </div>
                )}
              </Reveal>
            );
          })}

          {/* Card 4: Direct Desk */}
          <Reveal delay={staggerDelay(3)} className="h-full flex">
            <article className="w-full h-full p-6 bg-[#111111] border border-[#FBBF24]/40 rounded-[8px] flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="inline-flex items-center px-2.5 py-1 bg-[#FBBF24]/10 border border-[#FBBF24]/35 text-[#FBBF24] text-[10px] font-mono font-bold tracking-widest uppercase rounded-[4px]">
                  DIRECT DESK
                </div>

                <h3 className="text-base font-black text-[#F5F5F5] uppercase tracking-tight">
                  NEED BULK OR BESPOKE HELP?
                </h3>

                <p className="text-sm text-[#A3A3A3] leading-relaxed font-sans">
                  Message our print specialists for custom capsule runs, colour matching, or pre-flight artwork checks.
                </p>
              </div>

              <div className="space-y-2.5 pt-2">
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Chat with District19 on WhatsApp, opens in a new tab"
                  className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 bg-[#25D366]/10 hover:bg-[#25D366]/20 border border-[#25D366] text-[#4ADE80] font-bold text-xs uppercase font-mono rounded-[4px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24]"
                >
                  <WhatsAppIcon variant="outline" size={16} />
                  <span>CHAT ON WHATSAPP</span>
                </a>

                <a
                  href={siteConfig.social.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 bg-[#161616] hover:bg-[#1E1E1E] border border-white/15 hover:border-[#FBBF24] text-[#F5F5F5] font-mono font-semibold text-xs uppercase rounded-[4px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24]"
                >
                  <Instagram className="w-4 h-4 text-[#D4D4D4]" strokeWidth={1.75} aria-hidden="true" />
                  <span>DM ON INSTAGRAM</span>
                </a>
              </div>
            </article>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
