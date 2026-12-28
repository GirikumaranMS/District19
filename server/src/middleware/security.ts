import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { env } from "../config/env.js";

export function parseAllowedOrigins(frontendUrl: string): string[] {
  const configured = frontendUrl
    .split(",")
    .map((s) => s.trim().replace(/\/$/, ""))
    .filter(Boolean);

  const devDefaults =
    env.NODE_ENV !== "production"
      ? ["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:3000"]
      : [];

  return Array.from(new Set([...configured, ...devDefaults]));
}

export const securityHelmet = helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" },
});

export function buildCorsMiddleware() {
  const allowlist = parseAllowedOrigins(env.FRONTEND_URL);
  return cors({
    origin(origin, callback) {
      if (!origin) {
        callback(null, true);
        return;
      }
      const clean = origin.trim().replace(/\/$/, "");
      if (allowlist.includes(clean)) {
        callback(null, true);
      } else {
        callback(new Error(`CORS origin rejected: ${clean}`));
      }
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
  });
}

export const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: "RATE_LIMITED",
      message: "Too many requests, please try again shortly.",
    },
  },
});

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: "AUTH_RATE_LIMITED",
      message: "Too many authentication attempts, please wait before retrying.",
    },
  },
});
