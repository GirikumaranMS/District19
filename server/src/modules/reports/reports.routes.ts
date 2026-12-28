import { Router } from "express";
import { getSupabaseAdmin } from "../../config/supabase.js";
import type { createAuthMiddleware } from "../../middleware/auth.js";
import { AppError, sendSuccess } from "../../utils/api-response.js";

export function buildReportsRouter(authMiddleware: ReturnType<typeof createAuthMiddleware>) {
  const { requireAuth, requireRole } = authMiddleware;
  const router = Router();
  router.use(requireAuth, requireRole("admin", "order_staff", "production_staff"));

  router.get("/dashboard", async (_req, res, next) => {
    try {
      const supabase = getSupabaseAdmin();
      if (!supabase) {
        throw new AppError(503, "SERVICE_UNAVAILABLE", "Supabase backend is not configured.");
      }

      const [ordersRes, jobsRes, invRes, matsRes] = await Promise.all([
        supabase.from("orders").select("id, status, payment_status, total_inr, created_at"),
        supabase.from("production_jobs").select("id, status, quality_status, quantity"),
        supabase.from("inventory").select("id, sku, on_hand, reserved, reorder_level"),
        supabase.from("materials").select("id, sku, name, on_hand, reorder_level"),
      ]);

      const orders = ordersRes.data ?? [];
      const jobs = jobsRes.data ?? [];
      const inv = invRes.data ?? [];
      const mats = matsRes.data ?? [];

      const paidRevenueInr = orders
        .filter((o) => o.payment_status === "PAID")
        .reduce((s, o) => s + Number(o.total_inr ?? 0), 0);

      const pendingJobsCount = jobs.filter(
        (j) => !["DISPATCHED", "DELIVERED", "CANCELLED"].includes(String(j.status))
      ).length;

      const lowStockSkus = inv.filter(
        (i) => Number(i.on_hand) - Number(i.reserved) <= Number(i.reorder_level)
      );
      const lowStockMaterials = mats.filter(
        (m) => Number(m.on_hand) <= Number(m.reorder_level)
      );

      const ordersByStatus = orders.reduce<Record<string, number>>((acc, o) => {
        const key = String(o.status);
        acc[key] = (acc[key] ?? 0) + 1;
        return acc;
      }, {});

      return sendSuccess(res, {
        kpis: {
          totalOrders: orders.length,
          paidOrders: orders.filter((o) => o.payment_status === "PAID").length,
          totalRevenueInr: Math.round(paidRevenueInr * 100) / 100,
          activeProductionJobs: pendingJobsCount,
          lowStockSkuCount: lowStockSkus.length,
          lowStockMaterialCount: lowStockMaterials.length,
        },
        ordersByStatus,
        lowStockSkus,
        lowStockMaterials,
      });
    } catch (err) {
      return next(err);
    }
  });

  router.get("/customers", requireRole("admin", "order_staff"), async (_req, res, next) => {
    try {
      const supabase = getSupabaseAdmin();
      if (!supabase) {
        throw new AppError(503, "SERVICE_UNAVAILABLE", "Supabase backend is not configured.");
      }

      const [{ data: profiles, error }, { data: orders }] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, email, full_name, phone, role, is_active, created_at")
          .order("created_at", { ascending: false })
          .limit(200),
        supabase.from("orders").select("user_id, total_inr, payment_status"),
      ]);

      if (error) throw new AppError(500, "CUSTOMER_QUERY_FAILED", error.message);

      const stats = new Map<string, { orderCount: number; spentInr: number }>();
      for (const o of orders ?? []) {
        if (!o.user_id) continue;
        const curr = stats.get(String(o.user_id)) ?? { orderCount: 0, spentInr: 0 };
        curr.orderCount += 1;
        if (o.payment_status === "PAID") {
          curr.spentInr += Number(o.total_inr ?? 0);
        }
        stats.set(String(o.user_id), curr);
      }

      const customers = (profiles ?? []).map((p) => ({
        id: String(p.id),
        email: String(p.email),
        fullName: String(p.full_name),
        phone: (p.phone as string | null) ?? null,
        role: String(p.role),
        isActive: Boolean(p.is_active),
        createdAt: String(p.created_at),
        orderCount: stats.get(String(p.id))?.orderCount ?? 0,
        spentInr: Math.round((stats.get(String(p.id))?.spentInr ?? 0) * 100) / 100,
      }));

      return sendSuccess(res, { customers });
    } catch (err) {
      return next(err);
    }
  });

  router.get("/audit-logs", requireRole("admin"), async (_req, res, next) => {
    try {
      const supabase = getSupabaseAdmin();
      if (!supabase) {
        throw new AppError(503, "SERVICE_UNAVAILABLE", "Supabase backend is not configured.");
      }
      const { data, error } = await supabase
        .from("audit_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);

      if (error) throw new AppError(500, "AUDIT_QUERY_FAILED", error.message);
      return sendSuccess(res, { logs: data ?? [] });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
