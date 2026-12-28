import pino from "pino";
import { env } from "./env.js";

export const logger = pino({
  level: env.NODE_ENV === "test" ? "silent" : env.NODE_ENV === "production" ? "info" : "debug",
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      "*.password",
      "*.secret",
      "*.token",
      "*.serviceRoleKey",
      "*.apiKey",
    ],
    censor: "[REDACTED]",
  },
  base: {
    service: "district19-api",
    env: env.NODE_ENV,
  },
});
