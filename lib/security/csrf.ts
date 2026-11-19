import { NextResponse } from "next/server";

const ALLOWED_ORIGIN_PATTERNS = [
  /^http:\/\/localhost(:[0-9]+)?$/,
  /^http:\/\/127\.0\.0\.1(:[0-9]+)?$/,
  /^http:\/\/admin\.localhost(:[0-9]+)?$/,
  /^https:\/\/(www\.)?district19\.in$/,
  /^https:\/\/admin\.district19\.in$/,
];

/**
 * Validates request Origin/Referer for state-changing HTTP mutations (POST, PUT, DELETE, PATCH).
 * Rejects cross-origin requests from untrusted third parties.
 */
export function validateCsrf(req: Request): { isValid: boolean; errorResponse?: NextResponse } {
  const method = req.method.toUpperCase();

  // Safe HTTP methods do not require CSRF validation
  if (["GET", "HEAD", "OPTIONS"].includes(method)) {
    return { isValid: true };
  }

  const origin = req.headers.get("origin");
  const referer = req.headers.get("referer");

  // Check origin if present
  if (origin) {
    const isAllowed = ALLOWED_ORIGIN_PATTERNS.some((pattern) => pattern.test(origin));
    if (!isAllowed) {
      return {
        isValid: false,
        errorResponse: NextResponse.json(
          { error: "Forbidden: Cross-site request rejected (invalid origin)", code: "CSRF_ORIGIN_INVALID" },
          { status: 403 }
        ),
      };
    }
    return { isValid: true };
  }

  // Fallback to referer check
  if (referer) {
    try {
      const refererUrl = new URL(referer);
      const refererOrigin = refererUrl.origin;
      const isAllowed = ALLOWED_ORIGIN_PATTERNS.some((pattern) => pattern.test(refererOrigin));
      if (!isAllowed) {
        return {
          isValid: false,
          errorResponse: NextResponse.json(
            { error: "Forbidden: Cross-site request rejected (invalid referer)", code: "CSRF_REFERER_INVALID" },
            { status: 403 }
          ),
        };
      }
      return { isValid: true };
    } catch {
      return {
        isValid: false,
        errorResponse: NextResponse.json(
          { error: "Forbidden: Malformed referer header", code: "CSRF_MALFORMED_HEADER" },
          { status: 403 }
        ),
      };
    }
  }

  // If both origin and referer are missing in browser environment, check for custom header
  const customHeader = req.headers.get("x-requested-with") || req.headers.get("x-district19-client");
  if (!customHeader && process.env.NODE_ENV === "production") {
    return {
      isValid: false,
      errorResponse: NextResponse.json(
        { error: "Forbidden: Missing origin and CSRF verification headers", code: "CSRF_HEADER_MISSING" },
        { status: 403 }
      ),
    };
  }

  return { isValid: true };
}
