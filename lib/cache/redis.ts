import crypto from "crypto";
import Redis from "ioredis";

type GlobalWithRedis = typeof globalThis & {
  __d19RedisClient?: Redis | null;
  __d19RedisInitAttempted?: boolean;
  __d19RedisUnhealthyUntil?: number;
  __d19RedisLastWarn?: number;
};

const globalForRedis = globalThis as GlobalWithRedis;

export function isRedisConfigured(): boolean {
  return Boolean(process.env.REDIS_URL && process.env.REDIS_URL.trim().length > 0);
}

function logRedisWarning(context: string, err?: unknown) {
  const now = Date.now();
  if (!globalForRedis.__d19RedisLastWarn || now - globalForRedis.__d19RedisLastWarn > 15_000) {
    globalForRedis.__d19RedisLastWarn = now;
    const msg = err instanceof Error ? err.message : String(err || "unknown error");
    console.warn(`[Redis] ${context} — falling back to PostgreSQL: ${msg}`);
  }
}

export function getRedisClient(): Redis | null {
  if (!isRedisConfigured()) return null;

  if (
    globalForRedis.__d19RedisUnhealthyUntil &&
    Date.now() < globalForRedis.__d19RedisUnhealthyUntil
  ) {
    return null;
  }

  if (globalForRedis.__d19RedisClient) {
    return globalForRedis.__d19RedisClient;
  }

  if (globalForRedis.__d19RedisInitAttempted && !globalForRedis.__d19RedisClient) {
    return null;
  }

  globalForRedis.__d19RedisInitAttempted = true;
  const rawUrl = process.env.REDIS_URL!.trim();
  const password = process.env.REDIS_PASSWORD?.trim() || undefined;
  const useTls =
    process.env.REDIS_TLS === "true" || rawUrl.startsWith("rediss://");

  try {
    const client = new Redis(rawUrl, {
      password,
      ...(useTls ? { tls: { rejectUnauthorized: false } } : {}),
      lazyConnect: true,
      connectTimeout: 1500,
      commandTimeout: 1500,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      retryStrategy(times) {
        if (times > 1) return null;
        return 100;
      },
    });

    client.on("error", (err) => {
      globalForRedis.__d19RedisUnhealthyUntil = Date.now() + 15_000;
      logRedisWarning("Connection error", err);
    });

    client.on("ready", () => {
      globalForRedis.__d19RedisUnhealthyUntil = 0;
    });

    globalForRedis.__d19RedisClient = client;
    return client;
  } catch (err) {
    globalForRedis.__d19RedisUnhealthyUntil = Date.now() + 15_000;
    logRedisWarning("Initialization failed", err);
    return null;
  }
}

async function ensureConnected(client: Redis): Promise<boolean> {
  if (client.status === "ready") return true;
  if (client.status === "connecting" || client.status === "reconnecting") {
    return true;
  }
  if (client.status === "wait" || client.status === "end" || client.status === "close") {
    try {
      await client.connect();
      return String(client.status) === "ready";
    } catch (err) {
      globalForRedis.__d19RedisUnhealthyUntil = Date.now() + 15_000;
      logRedisWarning("Connect failed", err);
      return false;
    }
  }
  return false;
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  const client = getRedisClient();
  if (!client) return null;
  try {
    const ready = await ensureConnected(client);
    if (!ready) return null;
    const raw = await client.get(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch (err) {
    globalForRedis.__d19RedisUnhealthyUntil = Date.now() + 15_000;
    logRedisWarning(`GET ${key} failed`, err);
    return null;
  }
}

export async function cacheSet(key: string, value: unknown, ttlSeconds: number): Promise<void> {
  const client = getRedisClient();
  if (!client) return;
  try {
    const ready = await ensureConnected(client);
    if (!ready) return;
    const payload = JSON.stringify(value);
    if (ttlSeconds > 0) {
      await client.set(key, payload, "EX", Math.round(ttlSeconds));
    } else {
      await client.set(key, payload);
    }
  } catch (err) {
    globalForRedis.__d19RedisUnhealthyUntil = Date.now() + 15_000;
    logRedisWarning(`SET ${key} failed`, err);
  }
}

export async function cacheDel(...keys: string[]): Promise<void> {
  const clean = keys.filter(Boolean);
  if (clean.length === 0) return;
  const client = getRedisClient();
  if (!client) return;
  try {
    const ready = await ensureConnected(client);
    if (!ready) return;
    await client.del(...clean);
  } catch (err) {
    logRedisWarning(`DEL ${clean.join(",")} failed`, err);
  }
}

export async function cacheDelPattern(pattern: string): Promise<number> {
  const client = getRedisClient();
  if (!client) return 0;
  let deleted = 0;
  try {
    const ready = await ensureConnected(client);
    if (!ready) return 0;
    let cursor = "0";
    do {
      const [nextCursor, keys] = await client.scan(
        cursor,
        "MATCH",
        pattern,
        "COUNT",
        200
      );
      cursor = nextCursor;
      if (keys.length > 0) {
        deleted += await client.del(...keys);
      }
    } while (cursor !== "0");
    return deleted;
  } catch (err) {
    logRedisWarning(`SCAN/DEL ${pattern} failed`, err);
    return deleted;
  }
}

/**
 * Cache-aside pattern: reads Redis first, falls back to DB fetcher on miss/error,
 * and populates Redis asynchronously/safely with the given TTL.
 */
export async function cacheGetOrSet<T>(
  key: string,
  ttlSeconds: number,
  fetcher: () => Promise<T>,
  options?: { shouldCache?: (val: T) => boolean }
): Promise<{ value: T; source: "redis" | "db" }> {
  const cached = await cacheGet<T>(key);
  if (cached !== null) {
    return { value: cached, source: "redis" };
  }

  const fresh = await fetcher();
  const canCache = options?.shouldCache ? options.shouldCache(fresh) : fresh !== null && fresh !== undefined;
  if (canCache) {
    await cacheSet(key, fresh, ttlSeconds);
  }
  return { value: fresh, source: "db" };
}

export function hashFilterKey(input: unknown): string {
  return crypto
    .createHash("sha1")
    .update(JSON.stringify(input))
    .digest("hex")
    .slice(0, 16);
}

export const CACHE_TTLS = {
  PRODUCT_DETAIL: 30 * 60, // 30 minutes
  PRODUCT_LIST: 10 * 60, // 10 minutes
  HOME_LATEST: 15 * 60, // 15 minutes
  SEARCH_INDEX: 15 * 60, // 15 minutes
  SEARCH_RESULTS: 10 * 60, // 10 minutes
  CATEGORIES: 60 * 60, // 60 minutes
  COLLECTIONS: 60 * 60, // 60 minutes
  SETTINGS: 30 * 60, // 30 minutes
  FEEDBACK: 15 * 60, // 15 minutes
  LOCATIONS: 60 * 60, // 60 minutes
} as const;

export const CACHE_KEYS = {
  productDetail: (slug: string) => `product:${slug}`,
  productRelated: (productId: string) => `product:related:${productId}`,
  productList: (filterSig: string, page = 1) => `products:list:${filterSig}:${page}`,
  homeLatest: (isProd: boolean) => `products:home:${isProd ? "prod" : "dev"}`,
  searchIndex: (isProd: boolean) => `products:search-index:${isProd ? "prod" : "dev"}`,
  searchResults: (querySig: string) => `products:search:${querySig}`,
  categoriesList: () => "categories:list",
  collectionsList: () => "collections:list",
  categoryPage: (slug: string) => `category:page:${slug}`,
  collectionPage: (slug: string) => `collection:page:${slug}`,
  settingsPublic: () => "store:settings:public",
  policy: () => "store:policy",
  feedbackApproved: () => "feedback:approved",
  geoStates: () => "geo:states:v1",
  geoDistricts: (stateId: string) => `geo:districts:${stateId}`,
  geoCities: (districtId: string) => `geo:cities:${districtId}`,
  geoPincode: (code: string) => `geo:pincode:${code}`,
  shippingDefaults: () => "shipping:defaults:v1",
} as const;

export async function invalidateProductCache(opts?: {
  productId?: string | null;
  slug?: string | null;
}) {
  const exact: string[] = [
    CACHE_KEYS.homeLatest(true),
    CACHE_KEYS.homeLatest(false),
    CACHE_KEYS.searchIndex(true),
    CACHE_KEYS.searchIndex(false),
    CACHE_KEYS.categoriesList(),
    CACHE_KEYS.collectionsList(),
  ];
  if (opts?.slug) exact.push(CACHE_KEYS.productDetail(opts.slug));
  if (opts?.productId) exact.push(CACHE_KEYS.productRelated(opts.productId));

  await Promise.allSettled([
    cacheDel(...exact),
    cacheDelPattern("products:list:*"),
    cacheDelPattern("products:search:*"),
    cacheDelPattern("product:related:*"),
    cacheDelPattern("category:page:*"),
    cacheDelPattern("collection:page:*"),
    ...(opts?.slug ? [] : [cacheDelPattern("product:*")]),
  ]);
}

export async function invalidateCatalogCaches() {
  await Promise.allSettled([
    cacheDel(
      CACHE_KEYS.homeLatest(true),
      CACHE_KEYS.homeLatest(false),
      CACHE_KEYS.searchIndex(true),
      CACHE_KEYS.searchIndex(false),
      CACHE_KEYS.categoriesList(),
      CACHE_KEYS.collectionsList()
    ),
    cacheDelPattern("product:*"),
    cacheDelPattern("products:*"),
    cacheDelPattern("category:page:*"),
    cacheDelPattern("collection:page:*"),
  ]);
}

export async function invalidateSettingsCaches() {
  await Promise.allSettled([
    cacheDel(
      CACHE_KEYS.settingsPublic(),
      CACHE_KEYS.policy(),
      CACHE_KEYS.shippingDefaults()
    ),
  ]);
}

export async function invalidateFeedbackCache() {
  await cacheDel(CACHE_KEYS.feedbackApproved());
}

export async function invalidateShippingLocationCaches(pincode?: string | null) {
  await Promise.allSettled([
    cacheDel(CACHE_KEYS.geoStates(), CACHE_KEYS.shippingDefaults()),
    ...(pincode ? [cacheDel(CACHE_KEYS.geoPincode(pincode))] : [cacheDelPattern("geo:pincode:*")]),
    cacheDelPattern("geo:districts:*"),
    cacheDelPattern("geo:cities:*"),
  ]);
}

export async function flushAllDistrictCaches() {
  const results = await Promise.allSettled([
    cacheDelPattern("product:*"),
    cacheDelPattern("products:*"),
    cacheDelPattern("categories:*"),
    cacheDelPattern("collections:*"),
    cacheDelPattern("category:page:*"),
    cacheDelPattern("collection:page:*"),
    cacheDelPattern("store:*"),
    cacheDelPattern("feedback:*"),
    cacheDelPattern("geo:*"),
    cacheDelPattern("shipping:*"),
  ]);
  return results.reduce(
    (sum, r) => sum + (r.status === "fulfilled" ? r.value : 0),
    0
  );
}

export async function getRedisHealthInfo(): Promise<{
  configured: boolean;
  connected: boolean;
  pingMs: number | null;
}> {
  const configured = isRedisConfigured();
  if (!configured) {
    return { configured: false, connected: false, pingMs: null };
  }
  const client = getRedisClient();
  if (!client) {
    return { configured: true, connected: false, pingMs: null };
  }
  const t0 = performance.now();
  try {
    const ready = await ensureConnected(client);
    if (!ready) return { configured: true, connected: false, pingMs: null };
    const pong = await client.ping();
    return {
      configured: true,
      connected: pong === "PONG",
      pingMs: Number((performance.now() - t0).toFixed(1)),
    };
  } catch {
    return { configured: true, connected: false, pingMs: null };
  }
}
