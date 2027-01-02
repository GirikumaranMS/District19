import React from "react";
import { AnnouncementBar } from "@/components/layout/AnnouncementBar";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { WhatsAppWidget } from "@/components/ui/WhatsAppWidget";
import { StorefrontAnalyticsTracker } from "@/components/analytics/StorefrontAnalyticsTracker";
import { StoreThemeProvider } from "@/lib/store/store-theme-context";

export default function StoreLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <StoreThemeProvider>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-amber-400 focus:text-black focus:font-bold focus:text-xs focus:uppercase focus:tracking-wider focus:rounded focus:shadow-lg"
      >
        Skip to content
      </a>
      <AnnouncementBar />
      <Header />
      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        {children}
      </main>
      <Footer />
      <CartDrawer />
      <WhatsAppWidget />
      <StorefrontAnalyticsTracker />
    </StoreThemeProvider>
  );
}
