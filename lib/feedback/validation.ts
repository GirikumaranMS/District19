import { z } from "zod";
import prisma from "@/lib/db/prisma";

export const FEEDBACK_MAX_COMMENT_LENGTH = 500;

export const feedbackSubmitSchema = z.object({
  rating: z.coerce
    .number({ invalid_type_error: "Please choose a star rating between 1 and 5." })
    .int("Star rating must be a whole number from 1 to 5.")
    .min(1, "Please select a rating from 1 to 5 stars.")
    .max(5, "Rating cannot exceed 5 stars."),
  name: z
    .string({ required_error: "Your name is required." })
    .trim()
    .min(2, "Please enter your name (at least 2 characters).")
    .max(80, "Name cannot exceed 80 characters."),
  comment: z
    .string()
    .trim()
    .max(
      FEEDBACK_MAX_COMMENT_LENGTH,
      `Comment must be ${FEEDBACK_MAX_COMMENT_LENGTH} characters or fewer.`
    )
    .optional()
    .nullable(),
});

export const adminFeedbackUpdateSchema = z.object({
  id: z.string().trim().min(1, "Feedback ID is required."),
  status: z.enum(["PENDING", "APPROVED", "HIDDEN"], {
    errorMap: () => ({ message: "Status must be PENDING, APPROVED, or HIDDEN." }),
  }),
});

/**
 * Escapes HTML/XSS characters on the server before storing or returning feedback strings.
 */
export function escapeFeedbackHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/\//g, "&#x2F;");
}

/**
 * Reverses entity escaping strictly for safe React JSX text-node display.
 */
export function decodeFeedbackForDisplay(value: string | null | undefined): string {
  if (!value) return "";
  return value
    .replace(/&#x2F;/g, "/")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&gt;/g, ">")
    .replace(/&lt;/g, "<")
    .replace(/&amp;/g, "&");
}

export interface ApprovedFeedbackItem {
  id: string;
  name: string;
  rating: number;
  comment: string | null;
  createdAt: string;
}

export type RatingBreakdown = Record<1 | 2 | 3 | 4 | 5, number>;

export interface ApprovedFeedbackSummary {
  feedbacks: ApprovedFeedbackItem[];
  averageRating: number;
  totalRatings: number;
  breakdown: RatingBreakdown;
}

export async function getApprovedFeedbackSummary(): Promise<ApprovedFeedbackSummary> {
  const [rows, stats, grouped] = await Promise.all([
    prisma.customerFeedback.findMany({
      where: { status: "APPROVED" },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        name: true,
        rating: true,
        comment: true,
        createdAt: true,
      },
    }),
    prisma.customerFeedback.aggregate({
      where: { status: "APPROVED" },
      _avg: { rating: true },
      _count: { id: true },
    }),
    prisma.customerFeedback.groupBy({
      by: ["rating"],
      where: { status: "APPROVED" },
      _count: { id: true },
    }),
  ]);

  const breakdown: RatingBreakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  for (const row of grouped) {
    if (row.rating >= 1 && row.rating <= 5) {
      breakdown[row.rating as 1 | 2 | 3 | 4 | 5] = row._count.id;
    }
  }

  const totalRatings = stats._count.id;
  const rawAvg = stats._avg.rating ?? 0;
  const averageRating = totalRatings > 0 ? Math.round(rawAvg * 10) / 10 : 0;

  return {
    feedbacks: rows.map((r) => ({
      id: r.id,
      name: r.name,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.createdAt.toISOString(),
    })),
    averageRating,
    totalRatings,
    breakdown,
  };
}
