import React from "react";
import { CustomerFeedbackSection } from "@/components/home/CustomerFeedbackSection";
import { getApprovedFeedbackSummary } from "@/lib/feedback/validation";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Customer Feedback",
  description: "Share your rating and read verified customer feedback for District19.",
};

export default async function FeedbackPage() {
  let feedbackSummary = {
    feedbacks: [] as Awaited<ReturnType<typeof getApprovedFeedbackSummary>>["feedbacks"],
    averageRating: 0,
    totalRatings: 0,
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
    />
  );
}
