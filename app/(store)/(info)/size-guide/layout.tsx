import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Size Guide",
};

export default function SizeGuideLayout({ children }: { children: React.ReactNode }) {
  return children;
}
