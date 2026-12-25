import React from "react";
import nextDynamic from "next/dynamic";
import { notFound } from "next/navigation";
import { Metadata } from "next";

export const dynamic = "force-dynamic";

const UiKitShowcase = nextDynamic(
  () => import("@/components/dev/UiKitShowcase").then((mod) => mod.UiKitShowcase),
  { ssr: false }
);

export const metadata: Metadata = {
  title: "UI Kit (Dev Only)",
  robots: { index: false, follow: false },
};

export default function DevUiKitPage() {
  // Strictly excluded in production builds / runtime
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return <UiKitShowcase />;
}
