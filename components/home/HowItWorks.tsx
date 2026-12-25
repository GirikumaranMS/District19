import React from "react";
import {
  ArrowRight,
  Layers,
  UploadCloud,
  Truck,
} from "lucide-react";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { siteConfig, getWhatsAppLink } from "@/config/site";
import { InstagramGlyph } from "@/components/ui/BrandSocialGlyphs";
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
    "Hi District19, I'd like help with a bulk or custom order."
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

              <div className="space-y-3 pt-2">
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Chat with District19 on WhatsApp, opens in a new tab"
                  className="group w-full min-h-16 flex items-center gap-3 px-3.5 bg-[#0F7A43] hover:bg-[#13894D] text-white font-sans rounded-[8px] transition-colors duration-200 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] focus-visible:ring-offset-2 focus-visible:ring-offset-[#111111]"
                >
                  <span className="w-10 h-10 shrink-0 rounded-[6px] bg-white/10 flex items-center justify-center">
                    <WhatsAppIcon variant="solid" size={22} />
                  </span>
                  <span className="min-w-0 flex-1 text-left">
                    <span className="block text-sm font-semibold leading-5">Chat on WhatsApp</span>
                    <span className="block text-xs text-white/80 leading-4">Bulk orders and quotes</span>
                  </span>
                  <ArrowRight className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:translate-x-[3px] motion-reduce:transition-none" aria-hidden="true" />
                </a>

                <a
                  href={siteConfig.social.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${siteConfig.social.instagramHandle} on Instagram, opens in a new tab`}
                  className="group w-full min-h-16 flex items-center gap-3 px-3.5 bg-[#151515] hover:bg-[#1d1d1d] border border-[#454545] text-[#F5F5F5] font-sans rounded-[8px] transition-colors duration-200 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] focus-visible:ring-offset-2 focus-visible:ring-offset-[#111111]"
                >
                  <span className="w-10 h-10 shrink-0 rounded-[6px] bg-gradient-to-br from-[#F9CE34] via-[#EE2A7B] to-[#6228D7] p-px flex items-center justify-center">
                    <span className="w-full h-full rounded-[5px] bg-[#151515] flex items-center justify-center">
                      <InstagramGlyph className="w-5 h-5 text-white" />
                    </span>
                  </span>
                  <span className="min-w-0 flex-1 text-left">
                    <span className="block text-sm font-semibold leading-5">Message on Instagram</span>
                    <span className="block text-xs text-neutral-400 leading-4">See our latest work</span>
                  </span>
                  <ArrowRight className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:translate-x-[3px] motion-reduce:transition-none" aria-hidden="true" />
                </a>
              </div>
            </article>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
