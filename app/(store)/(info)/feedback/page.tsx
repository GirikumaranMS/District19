import React from "react";
import { CustomerFeedbackSection } from "@/components/home/CustomerFeedbackSection";
import { getApprovedFeedbackSummary, type RatingBreakdown } from "@/lib/feedback/validation";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Feedback",
  description: "Read honest customer reviews and share your rating for District19.",
};

const EMPTY_BREAKDOWN: RatingBreakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };

export default async function FeedbackPage() {
  let feedbackSummary = {
    feedbacks: [] as Awaited<ReturnType<typeof getApprovedFeedbackSummary>>["feedbacks"],
    averageRating: 0,
    totalRatings: 0,
    breakdown: EMPTY_BREAKDOWN,
  };

  try {
    feedbackSummary = await getApprovedFeedbackSummary();
  } catch (error) {
    console.error("[feedback/page] Error fetching approved feedback:", error);
  }

  return (
    <CustomerFeedbackSection
      initialFeedbacks={feedbackSummary.feedbacks}
      initialAverageRating={feedbackSummary.averageRating}
      initialTotalRatings={feedbackSummary.totalRatings}
      initialBreakdown={feedbackSummary.breakdown}
    />
  );
}
