import type { Metadata } from "next";
import "./globals.css";
import siteConfig from "@/config/site";
import { AuthProvider } from "@/lib/store/auth-context";
import { CartProvider } from "@/lib/store/cart-context";
import { WishlistProvider } from "@/lib/store/wishlist-context";
import { InstagramDmProvider } from "@/components/ui/InstagramDmProvider";

function resolveMetadataBase(): URL {
  const raw = siteConfig.url?.trim() || "https://district19.in";
  try {
    return new URL(raw.startsWith("http://") || raw.startsWith("https://") ? raw : `https://${raw}`);
  } catch {
    return new URL("https://district19.in");
  }
}

export const metadata: Metadata = {
  metadataBase: resolveMetadataBase(),
  title: {
    default: siteConfig.name,
    template: `%s | ${siteConfig.name}`,
  },
  description:
    `Original graphic streetwear and custom T-shirt printing. Built to order with premium cotton and precision direct printing. ${siteConfig.shipping.dispatchLabel} across India.`,
  keywords: [
    "District19",
    "streetwear india",
    "custom t-shirt printing",
    "oversized t-shirts",
    "graphic tees",
    "made to order streetwear",
    "PAN India shipping",
  ],
  authors: [{ name: siteConfig.name }],
  icons: {
    icon: [
      { url: "/favicon.ico?v=3", sizes: "16x16 32x32 48x48", type: "image/x-icon" },
      { url: "/icon.png?v=3", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/favicon.ico?v=3",
    apple: [{ url: "/apple-icon.png?v=3", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    title: siteConfig.name,
    description:
      "Original graphic streetwear and custom T-shirt printing. Built to order with premium cotton and precision printing.",
    type: "website",
    locale: "en_IN",
    url: siteConfig.url,
    siteName: siteConfig.name,
  },
  twitter: {
    card: "summary_large_image",
    title: siteConfig.name,
    description:
      "Original graphic streetwear and custom T-shirt printing. Built to order with premium cotton and precision printing.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className="min-h-screen bg-[var(--background)] text-[var(--foreground)] antialiased selection:bg-amber-400 selection:text-black">
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var p=window.location.pathname||'';if(p.indexOf('/admin')===0||p.indexOf('/tech')===0)return;if(localStorage.getItem('district19-store-theme')==='light'){var r=document.documentElement;r.classList.add('store-light-mode');r.classList.remove('dark');}}catch(e){}})();`,
          }}
        />
        <AuthProvider>
          <CartProvider>
            <WishlistProvider>
              <InstagramDmProvider>{children}</InstagramDmProvider>
            </WishlistProvider>
          </CartProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
