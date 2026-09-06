import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/lib/store/auth-context";
import { CartProvider } from "@/lib/store/cart-context";
import { WishlistProvider } from "@/lib/store/wishlist-context";

export const metadata: Metadata = {
  title: "District19 — Men's Premium Oversized T-Shirts | 240-250 GSM French Terry | Wear Your Identity",
  description:
    "Exclusive Men's Streetwear Label. Premium 240–250 GSM French Terry heavyweight oversized t-shirts, high-definition DTF graphics, and custom designs with No MOQ. Fast PAN India express shipping.",
  keywords: [
    "District19",
    "men oversized t-shirt",
    "240 GSM French Terry",
    "250 GSM heavyweight tee",
    "men streetwear India",
    "DTF print t-shirts",
    "custom oversized tee no moq",
    "Wear Your Identity",
    "PAN India shipping streetwear",
  ],
  authors: [{ name: "District19" }],
  openGraph: {
    title: "District19 — Men's Oversized Streetwear | Wear Your Identity",
    description: "240-250 GSM French Terry heavyweight oversized tees engineered for men. DTF prints & custom designs with No MOQ.",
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
