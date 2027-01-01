import { describe, it, expect, vi, afterEach } from "vitest";
import fs from "fs";
import path from "path";
import nextConfig from "../next.config.mjs";
import { cacheGetOrSet, flushAllDistrictCaches, getRedisHealthInfo } from "../lib/cache/redis";

describe("Browser & Redis Caching Architecture", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("sets immutable Cache-Control on static assets and no-store on personal routes/APIs", async () => {
    const headerRules = await nextConfig.headers!();

    const imagesRule = headerRules.find((r) => r.source === "/images/:path*");
    expect(imagesRule?.headers.find((h) => h.key === "Cache-Control")?.value).toBe(
      "public, max-age=31536000, immutable"
    );

    const staticRule = headerRules.find((r) => r.source === "/_next/static/:path*");
    expect(staticRule?.headers.find((h) => h.key === "Cache-Control")?.value).toBe(
      "public, max-age=31536000, immutable"
    );

    for (const privatePath of ["/cart", "/checkout", "/account", "/wishlist", "/api/cart", "/api/checkout", "/api/orders"]) {
      const rule = headerRules.find((r) => r.source === privatePath);
      expect(rule, `Missing no-store header rule for ${privatePath}`).toBeDefined();
      const cc = rule?.headers.find((h) => h.key === "Cache-Control")?.value || "";
      expect(cc).toContain("no-store");
    }

    expect(nextConfig.compress).toBe(true);
  });

  it("gracefully falls back to DB fetcher when Redis is unset or unreachable", async () => {
    vi.stubEnv("REDIS_URL", "");
    const health = await getRedisHealthInfo();
    expect(health.configured).toBe(false);
    expect(health.connected).toBe(false);

    let dbCalls = 0;
    const res = await cacheGetOrSet("test:fallback:key", 60, async () => {
      dbCalls++;
      return { ok: true, items: [1, 2, 3] };
    });

    expect(res.source).toBe("db");
    expect(res.value).toEqual({ ok: true, items: [1, 2, 3] });
    expect(dbCalls).toBe(1);

    const cleared = await flushAllDistrictCaches();
    expect(cleared).toBe(0);
  });

  it("configures middleware to issue Cache-Control: no-store on personal routes", () => {
    const mw = fs.readFileSync(path.join(process.cwd(), "middleware.ts"), "utf-8");
    expect(mw).toContain("isPrivatePersonalRoute");
    expect(mw).toContain("no-store, no-cache, must-revalidate, private");
    expect(mw).toContain('sb-');
  });
});
