import express from "express";
import { pinoHttp } from "pino-http";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { getOpenApiSpec } from "./config/openapi.js";
import { isSupabaseConfigured } from "./config/supabase.js";
import { errorHandler, notFoundHandler } from "./middleware/error-handler.js";
import { apiRateLimiter, buildCorsMiddleware, securityHelmet } from "./middleware/security.js";
import { sendSuccess } from "./utils/api-response.js";

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  app.use(securityHelmet);
  app.use(buildCorsMiddleware());
  app.use(
    pinoHttp({
      logger,
      autoLogging: env.NODE_ENV !== "test",
    })
  );

  // Raw body preserved cleanly on Razorpay webhooks while parsing JSON elsewhere
  app.use(
    express.json({
      limit: "2mb",
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: Buffer }).rawBody = buf;
      },
    })
  );
  app.use(express.urlencoded({ extended: true }));

  app.use("/api/v1", apiRateLimiter);

  const v1 = express.Router();

  v1.get("/health", (_req, res) => {
    return sendSuccess(res, {
      status: "healthy",
      service: "district19-api",
      environment: env.NODE_ENV,
      supabaseConfigured: isSupabaseConfigured(),
      razorpayConfigured: Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET),
      timestamp: new Date().toISOString(),
    });
  });

  v1.get("/docs.json", (_req, res) => {
    return res.status(200).json(getOpenApiSpec("/api/v1"));
  });

  app.use("/api/v1", v1);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
