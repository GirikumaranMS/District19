"use client";

import React, { useState } from "react";
import { CheckCircle2, MessageSquarePlus, Star, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Reveal } from "@/components/ui/Reveal";
import {
  decodeFeedbackForDisplay,
  FEEDBACK_MAX_COMMENT_LENGTH,
  type ApprovedFeedbackItem,
} from "@/lib/feedback/validation";

interface CustomerFeedbackSectionProps {
  initialFeedbacks: ApprovedFeedbackItem[];
  initialAverageRating: number;
  initialTotalRatings: number;
}

function StarRow({ rating, size = "sm" }: { rating: number; size?: "sm" | "md" }) {
  const dim = size === "md" ? "w-4 h-4" : "w-3.5 h-3.5";
  return (
    <div className="flex items-center gap-1" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={`${dim} ${
            star <= rating ? "fill-[#FBBF24] text-[#FBBF24]" : "fill-neutral-800 text-neutral-700"
          }`}
          aria-hidden="true"
        />
      ))}
    </div>
  );
}

export function CustomerFeedbackSection({
  initialFeedbacks,
  initialAverageRating,
  initialTotalRatings,
}: CustomerFeedbackSectionProps) {
  const [feedbacks] = useState<ApprovedFeedbackItem[]>(initialFeedbacks);
  const [averageRating] = useState<number>(initialAverageRating);
  const [totalRatings] = useState<number>(initialTotalRatings);

  const [rating, setRating] = useState<number>(0);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [name, setName] = useState<string>("");
  const [comment, setComment] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [thankYouMsg, setThankYouMsg] = useState("");

  const activeStars = hoverRating || rating;

  const handleStarKeyDown = (e: React.KeyboardEvent, value: number) => {
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      setRating(Math.min(5, (value || 1) + 1));
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      setRating(Math.max(1, (value || 2) - 1));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setThankYouMsg("");

    if (rating < 1 || rating > 5) {
      setErrorMsg("Please choose a star rating from 1 to 5.");
      return;
    }

    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setErrorMsg("Please enter your name (at least 2 characters).");
      return;
    }

    const trimmedComment = comment.trim();
    if (trimmedComment.length > FEEDBACK_MAX_COMMENT_LENGTH) {
      setErrorMsg(`Comment must be ${FEEDBACK_MAX_COMMENT_LENGTH} characters or fewer.`);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-district19-client": "web",
        },
        body: JSON.stringify({
          rating,
          name: trimmedName,
          comment: trimmedComment || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.message || "Could not submit your feedback. Please try again.");
        return;
      }

      setThankYouMsg(
        data.message ||
          "Thank you for your feedback! Your rating has been submitted and is pending review."
      );
      setRating(0);
      setName("");
      setComment("");
    } catch {
      setErrorMsg("Network error while submitting feedback. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section
      id="feedback"
      aria-labelledby="feedback-heading"
      className="py-16 sm:py-20 bg-[#0A0A0A] border-b border-white/10 scroll-mt-[calc(var(--header-h)+24px)]"
    >
      <div className="d19-container space-y-10">
        {/* Header & Rating Summary */}
        <Reveal>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-white/10 pb-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#FBBF24]/10 border border-[#FBBF24]/30 text-[#FBBF24] text-[10px] font-mono font-bold tracking-widest uppercase">
                <MessageSquarePlus className="w-3 h-3" aria-hidden="true" />
                <span>CUSTOMER VOICE</span>
              </div>
              <h2
                id="feedback-heading"
                className="text-3xl sm:text-4xl font-black uppercase tracking-tight text-white"
              >
                FEEDBACK
              </h2>
              <p className="text-xs sm:text-sm text-[#A3A3A3]">
                Real ratings and comments shared by District19 customers.
              </p>
            </div>

            <div className="flex items-center gap-4 bg-[#111111] border border-white/10 rounded-[8px] px-4 py-3 self-start md:self-auto">
              <div>
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#A3A3A3]">
                  AVERAGE RATING
                </div>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="text-2xl font-black font-mono text-white tabular-nums">
                    {totalRatings > 0 ? averageRating.toFixed(1) : "—"}
                  </span>
                  <span className="text-xs font-mono text-[#A3A3A3]">/ 5.0</span>
                </div>
              </div>
              <div className="h-8 w-px bg-white/10" aria-hidden="true" />
              <div className="space-y-1">
                <StarRow rating={Math.round(averageRating)} size="md" />
                <div className="text-[11px] font-mono text-[#D4D4D4]">
                  {totalRatings} {totalRatings === 1 ? "rating" : "ratings"}
                </div>
              </div>
            </div>
          </div>
        </Reveal>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Submission Form (5 cols) */}
          <Reveal className="lg:col-span-5">
            <form
              onSubmit={handleSubmit}
              noValidate
              className="bg-[#111111] border border-white/10 rounded-[8px] p-6 space-y-5"
            >
              <div className="space-y-1">
                <h3 className="text-sm font-black uppercase tracking-wide text-white">
                  Share Your Experience
                </h3>
                <p className="text-xs text-[#A3A3A3]">
                  Fields marked * are required.
                </p>
              </div>

              {thankYouMsg && (
                <div
                  role="status"
                  className="p-3.5 bg-emerald-950/60 border border-emerald-700/70 rounded-[4px] flex items-start gap-2.5 text-xs text-emerald-300"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                  <span>{thankYouMsg}</span>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3.5 bg-red-950/60 border border-red-800/80 rounded-[4px] flex items-start gap-2.5 text-xs text-red-300"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* 1-5 Star Selector */}
              <div className="space-y-2">
                <span
                  id="feedback-rating-label"
                  className="block text-xs font-mono font-bold uppercase tracking-wider text-neutral-300"
                >
                  Rating *
                </span>
                <div
                  role="radiogroup"
                  aria-labelledby="feedback-rating-label"
                  className="flex items-center gap-1.5"
                >
                  {[1, 2, 3, 4, 5].map((star) => {
                    const selected = rating === star;
                    const lit = star <= activeStars;
                    return (
                      <button
                        key={star}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        aria-label={`${star} ${star === 1 ? "star" : "stars"}`}
                        onClick={() => setRating(star)}
                        onMouseEnter={() => setHoverRating(star)}
                        onMouseLeave={() => setHoverRating(0)}
                        onKeyDown={(e) => handleStarKeyDown(e, star)}
                        className="w-11 h-11 flex items-center justify-center rounded-[4px] bg-[#161616] border border-white/10 hover:border-[#FBBF24]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] transition-colors"
                      >
                        <Star
                          className={`w-5 h-5 transition-colors ${
                            lit ? "fill-[#FBBF24] text-[#FBBF24]" : "text-neutral-600"
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                    );
                  })}
                  <span className="ml-2 text-xs font-mono text-[#A3A3A3]">
                    {rating > 0 ? `${rating} / 5` : "Select stars"}
                  </span>
                </div>
              </div>

              {/* Name */}
              <div className="space-y-1.5">
                <label
                  htmlFor="feedback-name"
                  className="block text-xs font-mono font-bold uppercase tracking-wider text-neutral-300"
                >
                  Name *
                </label>
                <input
                  id="feedback-name"
                  type="text"
                  required
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  className="w-full h-11 px-3.5 bg-[#161616] border border-white/10 rounded-[4px] text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-[#FBBF24] focus:ring-1 focus:ring-[#FBBF24]"
                />
              </div>

              {/* Optional Comment */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="feedback-comment"
                    className="block text-xs font-mono font-bold uppercase tracking-wider text-neutral-300"
                  >
                    Comment (optional)
                  </label>
                  <span className="text-[11px] font-mono text-[#A3A3A3] tabular-nums">
                    {comment.length}/{FEEDBACK_MAX_COMMENT_LENGTH}
                  </span>
                </div>
                <textarea
                  id="feedback-comment"
                  rows={4}
                  maxLength={FEEDBACK_MAX_COMMENT_LENGTH}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Tell us about the fit, fabric feel, or print quality..."
                  className="w-full p-3.5 bg-[#161616] border border-white/10 rounded-[4px] text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-[#FBBF24] focus:ring-1 focus:ring-[#FBBF24]"
                />
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                isLoading={isSubmitting}
                className="w-full bg-[#FBBF24] hover:bg-amber-300 text-black font-black uppercase text-xs tracking-wider"
              >
                SUBMIT FEEDBACK
              </Button>
            </form>
          </Reveal>

          {/* Approved Feedback Display (7 cols) */}
          <div className="lg:col-span-7">
            {feedbacks.length === 0 ? (
              <div className="bg-[#111111] border border-white/10 rounded-[8px] p-10 text-center space-y-2">
                <Star className="w-6 h-6 mx-auto text-[#FBBF24]/70" aria-hidden="true" />
                <p className="text-base font-bold uppercase tracking-wide text-white">
                  No reviews yet
                </p>
                <p className="text-xs text-[#A3A3A3] font-mono">
                  Approved customer feedback will appear here once submitted and reviewed.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {feedbacks.map((item) => {
                  const displayName = decodeFeedbackForDisplay(item.name);
                  const displayComment = decodeFeedbackForDisplay(item.comment);
                  const formattedDate = new Date(item.createdAt).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  });
                  return (
                    <article
                      key={item.id}
                      className="bg-[#111111] border border-white/10 rounded-[8px] p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-3">
                        <StarRow rating={item.rating} />
                        {displayComment ? (
                          <p className="text-sm text-neutral-200 leading-relaxed break-words">
                            &ldquo;{displayComment}&rdquo;
                          </p>
                        ) : (
                          <p className="text-xs font-mono text-[#A3A3A3] italic">
                            Rated {item.rating} out of 5 stars
                          </p>
                        )}
                      </div>
                      <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2 text-xs font-mono">
                        <span className="font-bold text-white truncate">{displayName}</span>
                        <time
                          dateTime={item.createdAt}
                          className="text-[#A3A3A3] shrink-0 text-[11px]"
                        >
                          {formattedDate}
                        </time>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
