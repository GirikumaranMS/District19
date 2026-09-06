import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/lib/store/auth-context";
import { CartProvider } from "@/lib/store/cart-context";
import { WishlistProvider } from "@/lib/store/wishlist-context";

export const metadata: Metadata = {
  title: "District19 — Modern Premium Streetwear T-Shirts",
  description:
    "District19 is a modern streetwear & lifestyle label creating premium heavyweight everyday T-shirts with minimal aesthetics, bold graphics, and relaxed boxy silhouettes.",
  keywords: [
    "District19",
    "streetwear",
    "oversized t-shirt",
    "heavyweight cotton t-shirt",
    "graphic tees India",
    "240 GSM t-shirt",
    "urban streetwear",
  ],
  authors: [{ name: "District19" }],
  openGraph: {
    title: "District19 — Wear Your District",
    description: "Premium heavyweight streetwear built for everyday movement.",
    type: "website",
    locale: "en_IN",
    url: "https://district19.in",
    siteName: "District19",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#0A0A0A] text-white antialiased selection:bg-white selection:text-black">
        <AuthProvider>
          <CartProvider>
            <WishlistProvider>{children}</WishlistProvider>
          </CartProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
