"use client";

import React, { useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, Star } from "lucide-react";
import { useAuth } from "@/lib/store/auth-context";
import {
  decodeFeedbackForDisplay,
  FEEDBACK_MAX_COMMENT_LENGTH,
  type ApprovedFeedbackItem,
  type RatingBreakdown,
} from "@/lib/feedback/validation";

interface CustomerFeedbackSectionProps {
  initialFeedbacks: ApprovedFeedbackItem[];
  initialAverageRating: number;
  initialTotalRatings: number;
  initialBreakdown: RatingBreakdown;
}

const RATING_LABELS: Record<number, string> = {
  1: "Poor",
  2: "Fair",
  3: "Good",
  4: "Great",
  5: "Loved it",
};

const QUICK_TAGS = ["Fit", "Fabric", "Print quality", "Delivery"] as const;

function StarDisplay({ rating, size = "sm" }: { rating: number; size?: "sm" | "md" }) {
  const dim = size === "md" ? "w-5 h-5" : "w-4 h-4";
  return (
    <div className="flex items-center gap-1" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={`${dim} ${
            star <= rating ? "fill-[#FBBF24] text-[#FBBF24]" : "text-[#404040]"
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
  initialBreakdown,
}: CustomerFeedbackSectionProps) {
  const { user } = useAuth();
  const [feedbacks] = useState<ApprovedFeedbackItem[]>(initialFeedbacks);
  const [averageRating] = useState<number>(initialAverageRating);
  const [totalRatings] = useState<number>(initialTotalRatings);
  const [breakdown] = useState<RatingBreakdown>(initialBreakdown);

  const [rating, setRating] = useState<number>(0);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [name, setName] = useState<string>("");
  const [comment, setComment] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const prefilledUserRef = useRef(false);
  const firstStarBtnRef = useRef<HTMLButtonElement | null>(null);
  const commentTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (user?.name && !prefilledUserRef.current && !name.trim()) {
      setName(user.name);
      prefilledUserRef.current = true;
    }
  }, [user, name]);

  const activeStars = hoverRating || rating;
  const activeWord = activeStars > 0 ? RATING_LABELS[activeStars] : "";

  const handleStarKeyDown = (e: React.KeyboardEvent, value: number) => {
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      setRating(Math.min(5, (value || 0) + 1));
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      setRating(Math.max(1, (value || 2) - 1));
    }
  };

  const handleInsertTag = (tag: string) => {
    if (isSubmitting) return;
    setErrorMsg("");
    const snippet = `${tag}: `;
    setComment((prev) => {
      if (prev.toLowerCase().includes(`${tag.toLowerCase()}:`)) {
        return prev;
      }
      const next = prev.trim().length === 0 ? snippet : `${prev.trimEnd()}\n${snippet}`;
      return next.length <= FEEDBACK_MAX_COMMENT_LENGTH
        ? next
        : prev;
    });
    commentTextareaRef.current?.focus();
  };

  const focusReviewForm = () => {
    firstStarBtnRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    firstStarBtnRef.current?.focus({ preventScroll: true });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg("");
    setSuccessMsg("");

    if (rating < 1 || rating > 5) {
      setErrorMsg("Please select a star rating from 1 to 5.");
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
        setErrorMsg(data.message || "Could not post your review. Please try again.");
        return;
      }

      setSuccessMsg("Submitted for approval");
      setRating(0);
      setHoverRating(0);
      setComment("");
      setName(user?.name || "");
    } catch {
      setErrorMsg("Network error while posting your review. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section
      id="feedback"
      aria-labelledby="feedback-heading"
      className="min-h-[75vh] bg-[#0A0A0A] text-[#F5F5F5] py-12 sm:py-16 font-sans"
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Compact Header */}
        <header className="border-b border-[#262626] pb-6 space-y-2">
          <h1
            id="feedback-heading"
            className="text-3xl sm:text-4xl font-black uppercase tracking-tight text-white"
          >
            FEEDBACK
          </h1>
          <p className="text-sm sm:text-base text-[#B3B3B3]">
            Honest fit notes and reviews from people who wear District19.
          </p>
        </header>

        {/* Two-column layout: Reviews left (~60%) on desktop, Sticky form right (~40%); Mobile stacked with form first */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Reviews Column (Left on desktop, Second on mobile) */}
          <div className="lg:col-span-7 order-2 lg:order-1 space-y-6">
            {totalRatings === 0 ? (
              <div className="bg-[#141414] border border-[#262626] rounded-lg p-8 sm:p-12 text-center space-y-4">
                <h2 className="text-xl font-bold text-white">
                  Be the first to review District19
                </h2>
                <p className="text-sm text-[#B3B3B3] max-w-md mx-auto">
                  We only publish genuine feedback from customers. Share how the fit, cotton weight, and print held up for you.
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={focusReviewForm}
                    className="inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 rounded-full bg-amber-400 hover:bg-amber-300 border border-amber-400 text-sm font-bold text-[#0A0A0A] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24]"
                  >
                    Write the first review
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Average & 5-to-1 Star Breakdown */}
                <div className="bg-[#141414] border border-[#262626] rounded-lg p-6">
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
                    <div className="sm:col-span-5 space-y-2 sm:border-r sm:border-[#262626] sm:pr-6">
                      <div className="text-4xl font-black text-white tabular-nums">
                        {averageRating.toFixed(1)}
                      </div>
                      <StarDisplay rating={Math.round(averageRating)} size="md" />
                      <p className="text-sm text-[#B3B3B3]">
                        Based on {totalRatings} {totalRatings === 1 ? "review" : "reviews"}
                      </p>
                    </div>

                    <div className="sm:col-span-7 space-y-2" aria-label="Rating breakdown">
                      {([5, 4, 3, 2, 1] as const).map((starLevel) => {
                        const count = breakdown[starLevel] ?? 0;
                        const pct = totalRatings > 0 ? Math.round((count / totalRatings) * 100) : 0;
                        return (
                          <div key={starLevel} className="flex items-center gap-3 text-xs">
                            <span className="w-12 text-[#D4D4D4] shrink-0">
                              {starLevel} {starLevel === 1 ? "star" : "stars"}
                            </span>
                            <div className="flex-1 h-2 bg-[#0A0A0A] border border-[#262626] rounded-full overflow-hidden">
                              <div
                                className="h-full bg-[#FBBF24] transition-[width] duration-300"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="w-8 text-right text-[#B3B3B3] tabular-nums shrink-0">
                              {count}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Individual Review Cards */}
                <div className="space-y-4">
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
                        className="bg-[#141414] border border-[#262626] rounded-lg p-5 sm:p-6 space-y-3 transition-colors duration-150 hover:border-[#363636]"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="text-sm font-semibold text-white truncate">
                              {displayName}
                            </span>
                            <StarDisplay rating={item.rating} size="sm" />
                          </div>
                          <time dateTime={item.createdAt} className="text-xs text-[#B3B3B3] shrink-0">
                            {formattedDate}
                          </time>
                        </div>

                        {displayComment ? (
                          <p className="text-sm text-[#E5E5E5] leading-relaxed whitespace-pre-line break-words">
                            {displayComment}
                          </p>
                        ) : (
                          <p className="text-sm text-[#B3B3B3]">
                            Rated {item.rating} out of 5 stars.
                          </p>
                        )}
                      </article>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {/* Sticky Review Form Column (Right on desktop, First on mobile) */}
          <div className="lg:col-span-5 order-1 lg:order-2 lg:sticky lg:top-24">
            <form
              onSubmit={handleSubmit}
              noValidate
              aria-busy={isSubmitting}
              className="bg-[#141414] border border-[#262626] rounded-lg p-6 space-y-5"
            >
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-white">Leave a review</h2>
                <p className="text-sm text-[#B3B3B3]">
                  Select a rating and tell us what you think.
                </p>
              </div>

              {successMsg && (
                <div
                  role="status"
                  className="p-3.5 bg-emerald-950/50 border border-emerald-700/70 rounded-md flex items-center gap-2.5 text-sm text-emerald-200"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" aria-hidden="true" />
                  <span>{successMsg}</span>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3.5 bg-red-950/60 border border-red-800/80 rounded-md flex items-start gap-2.5 text-sm text-red-200"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" aria-hidden="true" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Unboxed Large Stars + Label */}
              <div className="space-y-2">
                <span id="feedback-rating-label" className="block text-sm font-medium text-[#E5E5E5]">
                  Your rating *
                </span>
                <div className="flex flex-wrap items-center gap-3">
                  <div
                    role="radiogroup"
                    aria-labelledby="feedback-rating-label"
                    className="flex items-center gap-1"
                  >
                    {[1, 2, 3, 4, 5].map((star) => {
                      const selected = rating === star;
                      const lit = star <= activeStars;
                      return (
                        <button
                          key={star}
                          ref={star === 1 ? firstStarBtnRef : undefined}
                          type="button"
                          role="radio"
                          disabled={isSubmitting}
                          aria-checked={selected}
                          aria-label={`${star} ${star === 1 ? "star" : "stars"} - ${RATING_LABELS[star]}`}
                          onClick={() => {
                            setRating(star);
                            setErrorMsg("");
                          }}
                          onMouseEnter={() => setHoverRating(star)}
                          onMouseLeave={() => setHoverRating(0)}
                          onKeyDown={(e) => handleStarKeyDown(e, star)}
                          className="p-1.5 rounded-md transition-transform duration-150 hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <Star
                            className={`w-8 h-8 transition-colors duration-150 ${
                              lit ? "fill-[#FBBF24] text-[#FBBF24]" : "text-[#525252] hover:text-[#737373]"
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                      );
                    })}
                  </div>

                  <span className="text-sm font-medium text-[#E5E5E5] min-w-[70px]">
                    {activeWord ? activeWord : <span className="text-[#B3B3B3] font-normal">Tap to rate</span>}
                  </span>
                </div>
              </div>

              {/* Name */}
              <div className="space-y-1.5">
                <label htmlFor="feedback-name" className="block text-sm font-medium text-[#E5E5E5]">
                  Your name *
                </label>
                <input
                  id="feedback-name"
                  type="text"
                  required
                  disabled={isSubmitting}
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full h-11 px-3.5 bg-[#0A0A0A] border border-[#262626] rounded-md text-sm text-white placeholder-[#737373] transition-colors duration-150 focus:outline-none focus:border-[#E5E5E5] focus:ring-1 focus:ring-[#E5E5E5] disabled:opacity-60 disabled:cursor-not-allowed"
                />
              </div>

              {/* Comment + Quick Tags */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="feedback-comment" className="block text-sm font-medium text-[#E5E5E5]">
                    Your review <span className="text-[#B3B3B3] font-normal">(optional)</span>
                  </label>
                  <span className="text-xs text-[#B3B3B3] tabular-nums">
                    {comment.length} / {FEEDBACK_MAX_COMMENT_LENGTH}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2" aria-label="Quick topic tags">
                  {QUICK_TAGS.map((tag) => {
                    const alreadyAdded = comment.toLowerCase().includes(`${tag.toLowerCase()}:`);
                    return (
                      <button
                        key={tag}
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => handleInsertTag(tag)}
                        className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] disabled:opacity-50 disabled:cursor-not-allowed ${
                          alreadyAdded
                            ? "bg-[#262626] border-[#404040] text-white"
                            : "bg-[#0A0A0A] border-[#262626] text-[#D4D4D4] hover:border-[#404040] hover:text-white"
                        }`}
                      >
                        + {tag}
                      </button>
                    );
                  })}
                </div>

                <textarea
                  ref={commentTextareaRef}
                  id="feedback-comment"
                  rows={4}
                  disabled={isSubmitting}
                  maxLength={FEEDBACK_MAX_COMMENT_LENGTH}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Write about the fit, fabric weight, print quality, or delivery..."
                  className="w-full p-3.5 bg-[#0A0A0A] border border-[#262626] rounded-md text-sm text-white placeholder-[#737373] transition-colors duration-150 focus:outline-none focus:border-[#E5E5E5] focus:ring-1 focus:ring-[#E5E5E5] disabled:opacity-60 disabled:cursor-not-allowed"
                />
                <p className="text-xs text-[#B3B3B3]">
                  Reviews go through quick moderation to filter spam before appearing publicly.
                </p>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full min-h-[44px] px-5 py-3 rounded-md bg-[#FBBF24] hover:bg-[#F59E0B] text-[#0A0A0A] text-sm font-bold transition-colors duration-150 inline-flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>{isSubmitting ? "Posting review..." : "Post review"}</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
