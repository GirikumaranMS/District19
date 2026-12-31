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
    return [
      {
        source: "/admin/:path*",
        headers: [
          {
            key: "X-Robots-Tag",
            value: "noindex, nofollow",
          },
        ],
      },
      {
        source: "/api/admin/:path*",
        headers: [
          {
            key: "X-Robots-Tag",
            value: "noindex, nofollow",
          },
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
