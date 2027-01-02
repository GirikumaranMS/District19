"use client";

import React, { useState } from "react";
import { Star, ShieldCheck, Plus, Check } from "lucide-react";
import { formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";

interface Review {
  id: string;
  userName: string;
  rating: number;
  title?: string | null;
  comment: string;
  isVerifiedPurchase: boolean;
  createdAt: string | Date;
}

interface ReviewSectionProps {
  productId: string;
  initialReviews: Review[];
}

export function ReviewSection({ productId, initialReviews }: ReviewSectionProps) {
  const [reviews, setReviews] = useState<Review[]>(initialReviews);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Form states
  const [name, setName] = useState("");
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [comment, setComment] = useState("");

  const totalReviews = reviews.length;
  const avgRating =
    totalReviews > 0
      ? (reviews.reduce((s, r) => s + r.rating, 0) / totalReviews).toFixed(1)
      : "5.0";

  const counts = [5, 4, 3, 2, 1].map((r) => ({
    stars: r,
    count: reviews.filter((rev) => rev.rating === r).length,
    percent: totalReviews > 0 ? (reviews.filter((rev) => rev.rating === r).length / totalReviews) * 100 : 0,
  }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !comment.trim()) return;

    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          userName: name,
          rating,
          title,
          comment,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSubmitError(
          res.status === 401
            ? "Please sign in with your District19 account before submitting a review."
            : data.message || "Could not submit your review. Please try again."
        );
        return;
      }

      if (data.review) {
        if (!data.pendingModeration) {
          setReviews([data.review, ...reviews]);
        }
        setSuccessMsg(
          data.pendingModeration
            ? "Thank you! Your review has been submitted for moderation."
            : "Your verified purchase review has been published."
        );
        setTimeout(() => {
          setIsModalOpen(false);
          setSuccessMsg(null);
          setName("");
          setTitle("");
          setComment("");
        }, 1600);
      }
    } catch (err) {
      console.error("Failed to post review", err);
      setSubmitError("Network error submitting review.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-10 pt-10 border-t border-[#222222]">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-xl font-black uppercase tracking-tight text-white">
            Customer Reviews ({totalReviews})
          </h3>
          <p className="text-xs text-neutral-400 font-mono mt-1">
            Real feedback from verified streetwear enthusiasts
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-2"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Write a Review</span>
        </Button>
      </div>

      {/* Ratings Overview Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 p-6 rounded-2xl bg-[#121212] border border-[#222222]">
        {/* Score Card */}
        <div className="flex flex-col items-center justify-center text-center space-y-2 border-b md:border-b-0 md:border-r border-[#222222] pb-6 md:pb-0 md:pr-6">
          <div className="text-5xl font-black font-mono text-white tracking-tighter">
            {avgRating}
          </div>
          <div className="flex items-center gap-1 text-amber-400">
            {[1, 2, 3, 4, 5].map((i) => (
              <Star
                key={i}
                className={`w-4 h-4 ${
                  i <= Math.round(parseFloat(avgRating))
                    ? "fill-amber-400"
                    : "text-neutral-700 fill-neutral-700"
                }`}
              />
            ))}
          </div>
          <p className="text-xs text-neutral-500 font-mono">
            Based on {totalReviews} verified ratings
          </p>
        </div>

        {/* Rating Breakdown Bars */}
        <div className="col-span-2 space-y-2 flex flex-col justify-center">
          {counts.map((item) => (
            <div key={item.stars} className="flex items-center gap-3 text-xs font-mono">
              <span className="w-12 text-neutral-400 flex items-center gap-1">
                <span>{item.stars}</span>
                <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
              </span>
              <div className="flex-1 h-2 rounded-full bg-[#222222] overflow-hidden">
                <div
                  className="h-full rounded-full bg-amber-400 transition-all duration-500"
                  style={{ width: `${item.percent}%` }}
                />
              </div>
              <span className="w-8 text-right text-neutral-500">{item.count}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Review Cards List */}
      <div className="space-y-4">
        {reviews.map((rev) => (
          <div
            key={rev.id}
            className="p-6 rounded-2xl bg-[#111111] border border-[#222222] space-y-3 hover:border-[#333] transition-colors"
          >
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold uppercase text-white tracking-wider">
                    {rev.userName}
                  </span>
                  {rev.isVerifiedPurchase && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-emerald-400 bg-emerald-950/60 px-2.5 py-0.5 rounded-full border border-emerald-800">
                      <ShieldCheck className="w-3 h-3" />
                      <span>Verified Purchase</span>
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1 text-amber-400 mt-1">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      className={`w-3.5 h-3.5 ${
                        s <= rev.rating ? "fill-amber-400" : "text-neutral-700"
                      }`}
                    />
                  ))}
                </div>
              </div>
              <span className="text-xs font-mono text-neutral-500">
                {formatDate(rev.createdAt)}
              </span>
            </div>

            {rev.title && (
              <h5 className="text-xs font-bold uppercase text-neutral-200 tracking-wider">
                {rev.title}
              </h5>
            )}

            <p className="text-xs text-neutral-400 leading-relaxed font-sans">
              {rev.comment}
            </p>
          </div>
        ))}
      </div>

      {/* Write Review Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setSubmitError(null);
        }}
        title="WRITE A PRODUCT REVIEW"
      >
        {successMsg ? (
          <div className="text-center py-8 space-y-3 text-emerald-400">
            <div className="w-12 h-12 rounded-full bg-emerald-950 border border-emerald-500 mx-auto flex items-center justify-center">
              <Check className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-white">
              Thank you for reviewing!
            </h4>
            <p className="text-xs text-neutral-400">{successMsg}</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {submitError && (
              <div className="p-3 rounded-xl bg-red-950/60 border border-red-800 text-red-400 text-xs font-mono">
                {submitError}
              </div>
            )}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-300 mb-2">
                Overall Rating
              </label>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    className="p-1 hover:scale-110 transition-transform"
                  >
                    <Star
                      className={`w-6 h-6 ${
                        star <= rating
                          ? "fill-amber-400 text-amber-400"
                          : "text-neutral-700 fill-neutral-700"
                      }`}
                    />
                  </button>
                ))}
                <span className="text-xs font-mono font-bold text-neutral-400 ml-2">
                  {rating} of 5 Stars
                </span>
              </div>
            </div>

            <Input
              label="Your Name / Handle"
              placeholder="e.g. Aarav S."
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />

            <Input
              label="Review Headline"
              placeholder="e.g. Perfect boxy fit and heavy drape"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />

            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-300">
                Detailed Review
              </label>
              <textarea
                rows={4}
                required
                placeholder="Share your experience regarding the fabric weight, collar feel, sizing, and streetwear styling..."
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                className="w-full rounded-xl bg-[#141414] border border-[#2a2a2a] p-3 text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-white transition-colors"
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              size="md"
              isLoading={isSubmitting}
              className="w-full mt-4"
            >
              SUBMIT REVIEW
            </Button>
          </form>
        )}
      </Modal>
    </div>
  );
}
