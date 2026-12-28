import express from "express";
import pinoHttp from "pino-http"; // checked next line
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { getOpenApiSpec } from "./config/openapi.js";
import { isSupabaseConfigured } from "./config/supabase.js";
import { createAuthMiddleware } from "./middleware/auth.js";
import { errorHandler, notFoundHandler } from "./middleware/error-handler.js";
import { apiRateLimiter, buildCorsMiddleware, securityHelmet } from "./middleware/security.js";
import { SupabaseAuthRepository } from "./modules/auth/auth.repository.js";
import { buildAuthRouter } from "./modules/auth/auth.routes.js";
import { AuthService } from "./modules/auth/auth.service.js";
import { SupabaseCatalogRepository } from "./modules/products/products.repository.js";
import { buildCatalogRouters } from "./modules/products/products.routes.js";
import { CatalogService } from "./modules/products/products.service.js";
import { SupabaseStorageProvider } from "./integrations/storage/storage.service.js";
import { SupabaseDesignRepository } from "./modules/designs/designs.repository.js";
import { buildDesignsRouter } from "./modules/designs/designs.routes.js";
import { DesignService } from "./modules/designs/designs.service.js";
import { sendSuccess } from "./utils/api-response.js";

export interface AppDependencies {
  authService?: AuthService;
  catalogService?: CatalogService;
  designService?: DesignService;
}

export function createApp(deps: AppDependencies = {}) {
  const authService = deps.authService ?? new AuthService(new SupabaseAuthRepository());
  const catalogService = deps.catalogService ?? new CatalogService(new SupabaseCatalogRepository());
  const designService =
    deps.designService ??
    new DesignService(new SupabaseDesignRepository(), new SupabaseStorageProvider());
  const authMiddleware = createAuthMiddleware(authService);

  const app = express();

  app.disable("x-powered-by");
  app.use(securityHelmet);
  app.use(buildCorsMiddleware());
  app.use(
    (pinoHttp as unknown as (opts: unknown) => express.RequestHandler)({
      logger,
      autoLogging: env.NODE_ENV !== "test",
    })
  );

  // Raw body preserved cleanly on Razorpay webhooks while supporting studio export payloads
  app.use(
    express.json({
      limit: "15mb",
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

  const catalogRouters = buildCatalogRouters(catalogService, authMiddleware);
  v1.use("/auth", buildAuthRouter(authService, authMiddleware));
  v1.use("/categories", catalogRouters.categoriesRouter);
  v1.use("/products", catalogRouters.productsRouter);
  v1.use("/variants", catalogRouters.variantsRouter);
  v1.use("/designs", buildDesignsRouter(designService, authMiddleware));

  app.use("/api/v1", v1);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
