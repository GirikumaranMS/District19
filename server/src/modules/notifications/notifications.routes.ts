import { Router } from "express";
import { getSupabaseAdmin } from "../../config/supabase.js";
import type { AuthenticatedRequest, createAuthMiddleware } from "../../middleware/auth.js";
import { AppError, sendSuccess } from "../../utils/api-response.js";

export function buildNotificationsRouter(authMiddleware: ReturnType<typeof createAuthMiddleware>) {
  const { requireAuth } = authMiddleware;
  const router = Router();
  router.use(requireAuth);

  router.get("/", async (req: AuthenticatedRequest, res, next) => {
    try {
      const supabase = getSupabaseAdmin();
      if (!supabase || !req.user) {
        return sendSuccess(res, { notifications: [] });
      }
      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", req.user.id)
        .order("created_at", { ascending: false })
        .limit(30);

      if (error) throw new AppError(500, "NOTIFICATIONS_QUERY_FAILED", error.message);
      return sendSuccess(res, { notifications: data ?? [] });
    } catch (err) {
      return next(err);
    }
  });

  router.patch("/:id/read", async (req: AuthenticatedRequest, res, next) => {
    try {
      const supabase = getSupabaseAdmin();
      if (!supabase || !req.user) {
        throw new AppError(503, "SERVICE_UNAVAILABLE", "Supabase backend is not configured.");
      }
      const { data, error } = await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("id", req.params.id)
        .eq("user_id", req.user.id)
        .select("*")
        .maybeSingle();

      if (error) throw new AppError(500, "NOTIFICATIONS_UPDATE_FAILED", error.message);
      if (!data) throw new AppError(404, "NOT_FOUND", "Notification not found.");
      return sendSuccess(res, { notification: data });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
