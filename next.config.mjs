const r2RemotePatterns = (() => {
  const patterns = [
    { protocol: "https", hostname: "**.r2.dev" },
    { protocol: "https", hostname: "**.r2.cloudflarestorage.com" },
    { protocol: "https", hostname: "media.district19.in" },
  ];
  const rawPublic = process.env.R2_PUBLIC_URL || process.env.NEXT_PUBLIC_R2_PUBLIC_URL;
  if (rawPublic) {
    try {
      const host = new URL(rawPublic).hostname;
      if (host && !patterns.some((p) => p.hostname === host)) {
        patterns.push({ protocol: "https", hostname: host });
      }
    } catch {}
  }
  return patterns;
})();

/** @type {import('next').NextConfig} */
const nextConfig = {
  distDir: process.env.NEXT_DIST_DIR || ".next",
  compress: true,
  poweredByHeader: false,
  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 31536000,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "plus.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
      {
        protocol: "https",
        hostname: "**.amazonaws.com",
      },
      ...r2RemotePatterns,
    ],
  },
  async redirects() {
    return [
      {
        source: "/returns",
        destination: "/",
        permanent: true, // 301 Permanent Redirect
      },
      {
        source: "/return",
        destination: "/",
        permanent: true,
      },
      {
        source: "/refunds",
        destination: "/",
        permanent: true,
      },
      {
        source: "/refund",
        destination: "/",
        permanent: true,
      },
      {
        source: "/exchange",
        destination: "/",
        permanent: true,
      },
      {
        source: "/custom-studio",
        destination: "/customize",
        permanent: false,
      },
    ];
  },
  async headers() {
    const immutableHeaders = [
      {
        key: "Cache-Control",
        value: "public, max-age=31536000, immutable",
      },
    ];
    const noStoreHeaders = [
      {
        key: "Cache-Control",
        value: "no-store, no-cache, must-revalidate, private",
      },
      {
        key: "Pragma",
        value: "no-cache",
      },
    ];

    return [
      {
        source: "/_next/static/:path*",
        headers: immutableHeaders,
      },
      {
        source: "/assets/:path*",
        headers: immutableHeaders,
      },
      {
        source: "/images/:path*",
        headers: immutableHeaders,
      },
      {
        source: "/mockups/:path*",
        headers: immutableHeaders,
      },
      {
        source: "/textures/:path*",
        headers: immutableHeaders,
      },
      {
        source: "/models/:path*",
        headers: immutableHeaders,
      },
      {
        source: "/brand/:path*",
        headers: immutableHeaders,
      },
      {
        source: "/cart",
        headers: noStoreHeaders,
      },
      {
        source: "/checkout",
        headers: noStoreHeaders,
      },
      {
        source: "/account",
        headers: noStoreHeaders,
      },
      {
        source: "/account/:path*",
        headers: noStoreHeaders,
      },
      {
        source: "/wishlist",
        headers: noStoreHeaders,
      },
      {
        source: "/wishlist/:path*",
        headers: noStoreHeaders,
      },
      {
        source: "/payment-status",
        headers: noStoreHeaders,
      },
      {
        source: "/order-confirmation/:path*",
        headers: noStoreHeaders,
      },
      {
        source: "/api/cart",
        headers: noStoreHeaders,
      },
      {
        source: "/api/cart/:path*",
        headers: noStoreHeaders,
      },
      {
        source: "/api/checkout",
        headers: noStoreHeaders,
      },
      {
        source: "/api/orders",
        headers: noStoreHeaders,
      },
      {
        source: "/api/orders/:path*",
        headers: noStoreHeaders,
      },
      {
        source: "/api/account/:path*",
        headers: noStoreHeaders,
      },
      {
        source: "/api/wishlist",
        headers: noStoreHeaders,
      },
      {
        source: "/api/wishlist/:path*",
        headers: noStoreHeaders,
      },
      {
        source: "/api/auth/:path*",
        headers: noStoreHeaders,
      },
      {
        source: "/api/payments/:path*",
        headers: noStoreHeaders,
      },
      {
        source: "/api/shipping/quote",
        headers: noStoreHeaders,
      },
      {
        source: "/admin/:path*",
        headers: [
          {
            key: "X-Robots-Tag",
            value: "noindex, nofollow",
          },
          ...noStoreHeaders,
        ],
      },
      {
        source: "/api/admin/:path*",
        headers: [
          {
            key: "X-Robots-Tag",
            value: "noindex, nofollow",
          },
          ...noStoreHeaders,
        ],
      },
      {
        source: "/tech/:path*",
        headers: [
          {
            key: "X-Robots-Tag",
            value: "noindex, nofollow",
          },
          ...noStoreHeaders,
        ],
      },
      {
        source: "/api/tech/:path*",
        headers: [
          {
            key: "X-Robots-Tag",
            value: "noindex, nofollow",
          },
          ...noStoreHeaders,
        ],
      },
      {
        source: "/:path*",
        headers: [
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
