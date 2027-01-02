import React from "react";
import Link from "next/link";
import { siteConfig } from "@/config/site";
import { MessageSquare, ShieldCheck, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Reveal } from "@/components/ui/Reveal";
import { ReviewsCoverflow } from "@/components/home/ReviewsCoverflow";

interface ReviewItem {
  id: string;
  rating: number;
  title?: string | null;
  comment?: string | null;
  userName?: string | null;
  authorName?: string | null;
  createdAt: Date;
  product?: { name: string } | null;
}

interface CommunityReviewsProps {
  reviews?: ReviewItem[];
}

export function CommunityReviews({ reviews = [] }: CommunityReviewsProps) {
  const hasReviews = reviews && reviews.length > 0;

  return (
    <section id="community-reviews" className="mx-2 sm:mx-4 my-6 sm:my-8 overflow-hidden rounded-[1.75rem] sm:rounded-[2rem] border border-white/[0.06] bg-[#0F0F10] py-16 sm:py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Section Header */}
        <Reveal>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#222] pb-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-[10px] font-mono font-bold tracking-widest uppercase">
                <ShieldCheck className="w-3 h-3" />
                <span>VERIFIED CUSTOMER TESTIMONIALS</span>
              </div>
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-black uppercase tracking-tight text-white">
                COMMUNITY REVIEWS
              </h2>
              <p className="text-xs sm:text-sm text-neutral-400 font-mono">
                Unfiltered feedback from verified buyers across India. Zero fake metrics.
              </p>
            </div>

            <div className="text-xs font-mono text-neutral-500 self-start md:self-auto">
              STATUS: <span className="text-white font-bold">{hasReviews ? `${reviews.length} VERIFIED REVIEWS` : "ZERO FAKE REVIEWS POLICY"}</span>
            </div>
          </div>
        </Reveal>

        {/* Real Reviews Grid OR Honest Empty State */}
        {hasReviews ? (
          <Reveal delay={100}>
            <ReviewsCoverflow
              reviews={reviews.map((rev) => ({
                id: rev.id,
                rating: rev.rating,
                title: rev.title,
                comment: rev.comment,
                authorName: rev.userName || rev.authorName,
                productName: rev.product?.name ?? null,
                dateLabel: new Date(rev.createdAt).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                }),
              }))}
            />
          </Reveal>
        ) : (
          <Reveal>
            <div className="p-8 sm:p-12 bg-[#0E0E0E] border border-[#222] rounded-2xl text-center space-y-5 max-w-2xl mx-auto shadow-2xl">
              <div className="w-14 h-14 rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center mx-auto text-amber-400">
                <MessageSquare className="w-6 h-6" />
              </div>

              <div className="space-y-2">
                <h3 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-white">
                  BE THE FIRST TO DROP A VERIFIED REVIEW
                </h3>
                <p className="text-xs sm:text-sm text-neutral-400 font-mono leading-relaxed max-w-lg mx-auto">
                  We believe in 100% authentic streetwear craftsmanship. We do not seed fabricated ratings or bot testimonials. Order your custom French Terry tee, test our prints, and share your experience with the District19 community.
                </p>
              </div>

              {/* Steps & Direct Action */}
              <div className="grid grid-cols-2 gap-3 max-w-md mx-auto pt-2 font-mono text-[11px]">
                <div className="p-3 bg-[#141414] border border-[#262626] rounded-xl text-left">
                  <div className="text-amber-400 font-bold">01 / ORDER</div>
                  <div className="text-neutral-400 mt-1">Get your custom tee or blank drop.</div>
                </div>
                <div className="p-3 bg-[#141414] border border-[#262626] rounded-xl text-left">
                  <div className="text-amber-400 font-bold">02 / TAG US</div>
                  <div className="text-neutral-400 mt-1">Tag {siteConfig.social.instagramHandle} on Instagram.</div>
                </div>
              </div>

              <div className="pt-3">
                <Link href="/customize">
                  <Button
                    variant="primary"
                    size="md"
                    className="bg-amber-500 hover:bg-amber-400 text-black font-extrabold uppercase text-xs tracking-wider px-8"
                  >
                    <span>ORDER YOUR 1-OF-1 PIECE</span>
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </Link>
              </div>
            </div>
          </Reveal>
        )}
      </div>
    </section>
  );
}
