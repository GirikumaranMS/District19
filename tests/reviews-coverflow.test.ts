import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ReviewsCoverflow, type CoverflowReview } from "@/components/home/ReviewsCoverflow";

const review = (i: number): CoverflowReview => ({
  id: `r${i}`,
  rating: 5 - (i % 2),
  title: `Title ${i}`,
  comment: `Comment ${i}`,
  authorName: i === 2 ? null : `Buyer ${i}`,
  dateLabel: "3 Dec 2026",
});

describe("ReviewsCoverflow", () => {
  it("renders every review with the first one active and a counter", () => {
    const html = renderToStaticMarkup(createElement(ReviewsCoverflow, { reviews: [1, 2, 3, 4, 5].map(review) }));
    expect(html).toContain('aria-roledescription="carousel"');
    expect(html.match(/aria-roledescription="slide"/g)?.length).toBe(5);
    // only the active (first) slide is exposed to assistive tech
    expect(html.match(/aria-hidden="false"/g)?.length).toBe(1);
    expect(html).toContain("01 / 05");
    expect(html).toContain("Verified Buyer"); // fallback author name
    expect(html).toContain('aria-label="5 out of 5 stars"');
  });

  it("hides the controls for a single review", () => {
    const html = renderToStaticMarkup(createElement(ReviewsCoverflow, { reviews: [review(1)] }));
    expect(html).not.toContain("Next review");
    expect(html).not.toContain("01 / 01");
  });
});
