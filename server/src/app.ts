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
import { LiveRazorpayGateway } from "./integrations/razorpay/razorpay.client.js";
import { SupabaseStorageProvider } from "./integrations/storage/storage.service.js";
import { SupabaseDesignRepository } from "./modules/designs/designs.repository.js";
import { buildDesignsRouter } from "./modules/designs/designs.routes.js";
import { DesignService } from "./modules/designs/designs.service.js";
import { SupabaseOrderRepository } from "./modules/orders/orders.repository.js";
import { buildOrderRouters } from "./modules/orders/orders.routes.js";
import { OrderService } from "./modules/orders/orders.service.js";
import { SupabasePaymentRepository } from "./modules/payments/payments.repository.js";
import { buildPaymentsRouter } from "./modules/payments/payments.routes.js";
import { PaymentService } from "./modules/payments/payments.service.js";
import {
  InventoryService,
  SupabaseInventoryRepository,
} from "./modules/inventory/inventory.service.js";
import { buildInventoryRouters } from "./modules/inventory/inventory.routes.js";
import {
  ProductionService,
  SupabaseProductionRepository,
} from "./modules/production/production.service.js";
import { buildProductionRouter } from "./modules/production/production.routes.js";
import {
  ShipmentService,
  SupabaseShipmentRepository,
  buildShipmentsRouter,
} from "./modules/shipments/shipments.routes.js";
import { buildReportsRouter } from "./modules/reports/reports.routes.js";
import { buildNotificationsRouter } from "./modules/notifications/notifications.routes.js";
import { sendSuccess } from "./utils/api-response.js";

export interface AppDependencies {
  authService?: AuthService;
  catalogService?: CatalogService;
  designService?: DesignService;
  orderService?: OrderService;
  paymentService?: PaymentService;
  inventoryService?: InventoryService;
  productionService?: ProductionService;
  shipmentService?: ShipmentService;
}

export function createApp(deps: AppDependencies = {}) {
  const authService = deps.authService ?? new AuthService(new SupabaseAuthRepository());
  const catalogService = deps.catalogService ?? new CatalogService(new SupabaseCatalogRepository());
  const designRepo = new SupabaseDesignRepository();
  const designService =
    deps.designService ?? new DesignService(designRepo, new SupabaseStorageProvider());
  const orderRepo = new SupabaseOrderRepository();
  const orderService = deps.orderService ?? new OrderService(orderRepo, designRepo);
  const paymentService =
    deps.paymentService ??
    new PaymentService(new SupabasePaymentRepository(), orderRepo, new LiveRazorpayGateway());
  const inventoryService =
    deps.inventoryService ?? new InventoryService(new SupabaseInventoryRepository());
  const productionService =
    deps.productionService ?? new ProductionService(new SupabaseProductionRepository());
  const shipmentService =
    deps.shipmentService ?? new ShipmentService(new SupabaseShipmentRepository());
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
  const orderRouters = buildOrderRouters(orderService, authMiddleware);
  const inventoryRouters = buildInventoryRouters(inventoryService, authMiddleware);
  v1.use("/auth", buildAuthRouter(authService, authMiddleware));
  v1.use("/categories", catalogRouters.categoriesRouter);
  v1.use("/products", catalogRouters.productsRouter);
  v1.use("/variants", catalogRouters.variantsRouter);
  v1.use("/designs", buildDesignsRouter(designService, authMiddleware));
  v1.use("/orders", orderRouters.ordersRouter);
  v1.use("/coupons", orderRouters.couponsRouter);
  v1.use("/payments", buildPaymentsRouter(paymentService, authMiddleware));
  v1.use("/inventory", inventoryRouters.inventoryRouter);
  v1.use("/materials", inventoryRouters.materialsRouter);
  v1.use("/production", buildProductionRouter(productionService, authMiddleware));
  v1.use("/shipments", buildShipmentsRouter(shipmentService, authMiddleware));
  v1.use("/reports", buildReportsRouter(authMiddleware));
  v1.use("/notifications", buildNotificationsRouter(authMiddleware));

  app.use("/api/v1", v1);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
