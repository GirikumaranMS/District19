/**
 * Client-safe same-origin redirect validator (prevents open redirects after login).
 */
export function sanitizeReturnUrl(rawUrl: string | null | undefined, fallback = "/account"): string {
  if (!rawUrl || typeof rawUrl !== "string") return fallback;
  const trimmed = rawUrl.trim();
  if (!trimmed) return fallback;

  if (trimmed.startsWith("/") && !trimmed.startsWith("//") && !trimmed.startsWith("/\\")) {
    if (trimmed.startsWith("/api/")) return fallback;
    return trimmed;
  }

  return fallback;
}
