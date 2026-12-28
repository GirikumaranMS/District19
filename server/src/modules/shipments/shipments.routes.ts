import { Router } from "express";
import { z } from "zod";
import { getSupabaseAdmin } from "../../config/supabase.js";
import {
  type ShippingProviderAdapter,
  UnifiedShippingAdapter,
} from "../../integrations/shiprocket/shiprocket.adapter.js";
import type { AuthenticatedRequest, createAuthMiddleware } from "../../middleware/auth.js";
import { AppError, sendSuccess } from "../../utils/api-response.js";

const upsertShipmentSchema = z.object({
  orderId: z.string().uuid(),
  provider: z.enum(["MANUAL", "SHIPROCKET"]).default("MANUAL"),
  carrierName: z.string().trim().min(2).max(80),
  trackingNumber: z.string().trim().max(100).optional(),
  trackingUrl: z.string().url().optional(),
});

const updateShipmentStatusSchema = z.object({
  status: z.enum([
    "PENDING",
    "CREATED",
    "PICKED_UP",
    "IN_TRANSIT",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
    "RETURNED",
    "CANCELLED",
  ]),
  trackingNumber: z.string().trim().max(100).optional(),
  trackingUrl: z.string().url().optional(),
});

export interface ShipmentRecord {
  id: string;
  orderId: string;
  provider: "MANUAL" | "SHIPROCKET";
  carrierName: string | null;
  trackingNumber: string | null;
  awbCode: string | null;
  status: string;
  trackingUrl: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  createdAt: string;
}

export interface ShipmentRepository {
  listShipments(): Promise<ShipmentRecord[]>;
  findByOrderId(orderId: string): Promise<{ shipment: ShipmentRecord; orderUserId: string | null } | null>;
  upsertForOrder(input: {
    orderId: string;
    provider: "MANUAL" | "SHIPROCKET";
    carrierName: string;
    trackingNumber: string | null;
    trackingUrl: string | null;
    shiprocketOrderId: string | null;
    shiprocketShipmentId: string | null;
    awbCode: string | null;
    status: string;
    actorId: string;
  }): Promise<ShipmentRecord>;
  getOrderSummary(orderId: string): Promise<{ id: string; orderNumber: string; userId: string | null } | null>;
  updateStatus(
    shipmentId: string,
    patch: { status: string; trackingNumber?: string; trackingUrl?: string; actorId: string }
  ): Promise<ShipmentRecord>;
}

function mapShipment(r: Record<string, unknown>): ShipmentRecord {
  return {
    id: String(r.id),
    orderId: String(r.order_id),
    provider: (r.provider as "MANUAL" | "SHIPROCKET") ?? "MANUAL",
    carrierName: (r.carrier_name as string | null) ?? null,
    trackingNumber: (r.tracking_number as string | null) ?? null,
    awbCode: (r.awb_code as string | null) ?? null,
    status: String(r.status),
    trackingUrl: (r.tracking_url as string | null) ?? null,
    shippedAt: (r.shipped_at as string | null) ?? null,
    deliveredAt: (r.delivered_at as string | null) ?? null,
    createdAt: String(r.created_at),
  };
}

export class SupabaseShipmentRepository implements ShipmentRepository {
  private requireClient() {
    const supabase = getSupabaseAdmin();
    if (!supabase) throw new AppError(503, "SERVICE_UNAVAILABLE", "Supabase backend is not configured.");
    return supabase;
  }

  async listShipments() {
    const supabase = this.requireClient();
    const { data, error } = await supabase
      .from("shipments")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw new AppError(500, "SHIPMENT_QUERY_FAILED", error.message);
    return (data ?? []).map((r) => mapShipment(r as Record<string, unknown>));
  }

  async findByOrderId(orderId: string) {
    const supabase = this.requireClient();
    const { data, error } = await supabase
      .from("shipments")
      .select("*, order:orders(user_id)")
      .eq("order_id", orderId)
      .maybeSingle();
    if (error) throw new AppError(500, "SHIPMENT_QUERY_FAILED", error.message);
    if (!data) return null;
    const ord = (data as Record<string, unknown>).order as { user_id?: string | null } | null;
    return { shipment: mapShipment(data as Record<string, unknown>), orderUserId: ord?.user_id ?? null };
  }

  async getOrderSummary(orderId: string) {
    const supabase = this.requireClient();
    const { data } = await supabase
      .from("orders")
      .select("id, order_number, user_id")
      .eq("id", orderId)
      .maybeSingle();
    return data
      ? { id: String(data.id), orderNumber: String(data.order_number), userId: (data.user_id as string | null) ?? null }
      : null;
  }

  async upsertForOrder(input: Parameters<ShipmentRepository["upsertForOrder"]>[0]) {
    const supabase = this.requireClient();
    const now = new Date().toISOString();
    const { data, error } = await supabase
      .from("shipments")
      .upsert(
        {
          order_id: input.orderId,
          provider: input.provider,
          carrier_name: input.carrierName,
          tracking_number: input.trackingNumber,
          tracking_url: input.trackingUrl,
          shiprocket_order_id: input.shiprocketOrderId,
          shiprocket_shipment_id: input.shiprocketShipmentId,
          awb_code: input.awbCode,
          status: input.status,
          shipped_at: input.trackingNumber ? now : null,
        },
        { onConflict: "order_id" }
      )
      .select("*")
      .single();

    if (error || !data) throw new AppError(500, "SHIPMENT_UPSERT_FAILED", error?.message || "Failed.");

    if (input.trackingNumber) {
      await supabase.from("orders").update({ status: "DISPATCHED" }).eq("id", input.orderId);
    }

    await supabase.from("audit_logs").insert({
      actor_id: input.actorId,
      action: "SHIPMENT_CREATED",
      entity_type: "SHIPMENT",
      entity_id: String(data.id),
      after_state: {
        orderId: input.orderId,
        provider: input.provider,
        carrierName: input.carrierName,
        trackingNumber: input.trackingNumber,
      },
    });

    return mapShipment(data as Record<string, unknown>);
  }

  async updateStatus(
    shipmentId: string,
    patch: { status: string; trackingNumber?: string; trackingUrl?: string; actorId: string }
  ) {
    const supabase = this.requireClient();
    const updates: Record<string, unknown> = { status: patch.status };
    if (patch.trackingNumber !== undefined) updates.tracking_number = patch.trackingNumber;
    if (patch.trackingUrl !== undefined) updates.tracking_url = patch.trackingUrl;
    if (patch.status === "PICKED_UP" || patch.status === "IN_TRANSIT") {
      updates.shipped_at = new Date().toISOString();
    }
    if (patch.status === "DELIVERED") {
      updates.delivered_at = new Date().toISOString();
    }

    const { data, error } = await supabase
      .from("shipments")
      .update(updates)
      .eq("id", shipmentId)
      .select("*")
      .single();

    if (error || !data) throw new AppError(404, "SHIPMENT_NOT_FOUND", error?.message || "Shipment not found.");

    if (patch.status === "DELIVERED") {
      await supabase.from("orders").update({ status: "DELIVERED" }).eq("id", data.order_id);
    } else if (patch.status === "PICKED_UP" || patch.status === "IN_TRANSIT") {
      await supabase.from("orders").update({ status: "DISPATCHED" }).eq("id", data.order_id);
    }

    return mapShipment(data as Record<string, unknown>);
  }
}

export class ShipmentService {
  constructor(
    private readonly repo: ShipmentRepository,
    private readonly adapter: ShippingProviderAdapter = new UnifiedShippingAdapter()
  ) {}

  listShipments() {
    return this.repo.listShipments();
  }

  async createOrDispatch(
    actorId: string,
    input: z.infer<typeof upsertShipmentSchema>
  ): Promise<ShipmentRecord> {
    const ord = await this.repo.getOrderSummary(input.orderId);
    if (!ord) throw new AppError(404, "ORDER_NOT_FOUND", "Order not found.");

    const dispatch = await this.adapter.dispatchShipment({
      orderId: ord.id,
      orderNumber: ord.orderNumber,
      provider: input.provider,
      carrierName: input.carrierName,
      trackingNumber: input.trackingNumber,
      trackingUrl: input.trackingUrl,
    });

    return this.repo.upsertForOrder({
      orderId: ord.id,
      provider: dispatch.provider,
      carrierName: dispatch.carrierName,
      trackingNumber: dispatch.trackingNumber,
      trackingUrl: dispatch.trackingUrl,
      shiprocketOrderId: dispatch.shiprocketOrderId,
      shiprocketShipmentId: dispatch.shiprocketShipmentId,
      awbCode: dispatch.awbCode,
      status: dispatch.status,
      actorId,
    });
  }

  updateStatus(
    shipmentId: string,
    patch: { status: string; trackingNumber?: string; trackingUrl?: string; actorId: string }
  ) {
    return this.repo.updateStatus(shipmentId, patch);
  }

  async getByOrder(orderId: string, actor: { id: string; role: string }) {
    const found = await this.repo.findByOrderId(orderId);
    if (!found) return null;
    const isStaff = ["admin", "order_staff", "production_staff"].includes(actor.role);
    if (found.orderUserId !== actor.id && !isStaff) {
      throw new AppError(403, "FORBIDDEN", "Forbidden.");
    }
    return found.shipment;
  }
}

export function buildShipmentsRouter(
  service: ShipmentService,
  authMiddleware: ReturnType<typeof createAuthMiddleware>
) {
  const { requireAuth, requireRole } = authMiddleware;
  const router = Router();
  router.use(requireAuth);

  router.get("/", requireRole("admin", "order_staff", "production_staff"), async (_req, res, next) => {
    try {
      const shipments = await service.listShipments();
      return sendSuccess(res, { shipments });
    } catch (err) {
      return next(err);
    }
  });

  router.get("/order/:orderId", async (req: AuthenticatedRequest, res, next) => {
    try {
      if (!req.user) throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
      const shipment = await service.getByOrder(req.params.orderId, req.user);
      return sendSuccess(res, { shipment });
    } catch (err) {
      return next(err);
    }
  });

  router.post("/", requireRole("admin", "order_staff"), async (req: AuthenticatedRequest, res, next) => {
    try {
      if (!req.user) throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
      const body = upsertShipmentSchema.parse(req.body);
      const shipment = await service.createOrDispatch(req.user.id, body);
      return sendSuccess(res, { shipment }, 201);
    } catch (err) {
      return next(err);
    }
  });

  router.patch(
    "/:shipmentId/status",
    requireRole("admin", "order_staff"),
    async (req: AuthenticatedRequest, res, next) => {
      try {
        if (!req.user) throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
        const body = updateShipmentStatusSchema.parse(req.body);
        const shipment = await service.updateStatus(req.params.shipmentId, {
          status: body.status,
          trackingNumber: body.trackingNumber,
          trackingUrl: body.trackingUrl,
          actorId: req.user.id,
        });
        return sendSuccess(res, { shipment });
      } catch (err) {
        return next(err);
      }
    }
  );

  return router;
}
