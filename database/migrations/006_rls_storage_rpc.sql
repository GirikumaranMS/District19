-- 006_rls_storage_rpc.sql
-- Row Level Security policies, anti-privilege-escalation triggers, and atomic transactional RPCs

-- Prevent users from self-escalating role via direct profile updates
CREATE OR REPLACE FUNCTION public.prevent_self_role_escalation()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF public.d19_current_user_id() IS NOT NULL AND NOT public.d19_has_role(ARRAY['admin']) THEN
      RAISE EXCEPTION 'Only an administrator may change user roles';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_profiles_role_guard ON public.profiles;
CREATE TRIGGER trg_profiles_role_guard
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_self_role_escalation();

-- Enable RLS across all sensitive tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.material_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.production_materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finished_goods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.designs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.design_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.production_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.production_job_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupon_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Profiles: own profile or admin
DROP POLICY IF EXISTS profiles_select ON public.profiles;
CREATE POLICY profiles_select ON public.profiles
  FOR SELECT USING (id = public.d19_current_user_id() OR public.d19_has_role(ARRAY['admin', 'order_staff', 'production_staff']));

DROP POLICY IF EXISTS profiles_update_self ON public.profiles;
CREATE POLICY profiles_update_self ON public.profiles
  FOR UPDATE USING (id = public.d19_current_user_id() OR public.d19_has_role(ARRAY['admin']));

-- Addresses: strictly own addresses or staff read
DROP POLICY IF EXISTS addresses_owner_all ON public.addresses;
CREATE POLICY addresses_owner_all ON public.addresses
  FOR ALL USING (user_id = public.d19_current_user_id() OR public.d19_has_role(ARRAY['admin', 'order_staff']));

-- Public read-only catalog (published products, active categories/variants/images, approved reviews)
DROP POLICY IF EXISTS categories_public_read ON public.categories;
CREATE POLICY categories_public_read ON public.categories
  FOR SELECT USING (is_active = TRUE OR public.d19_has_role(ARRAY['admin']));

DROP POLICY IF EXISTS products_public_read ON public.products;
CREATE POLICY products_public_read ON public.products
  FOR SELECT USING (is_published = TRUE OR public.d19_has_role(ARRAY['admin', 'production_staff', 'order_staff']));

DROP POLICY IF EXISTS variants_public_read ON public.product_variants;
CREATE POLICY variants_public_read ON public.product_variants
  FOR SELECT USING (is_active = TRUE OR public.d19_has_role(ARRAY['admin']));

DROP POLICY IF EXISTS images_public_read ON public.product_images;
CREATE POLICY images_public_read ON public.product_images
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS reviews_public_or_owner ON public.reviews;
CREATE POLICY reviews_public_or_owner ON public.reviews
  FOR SELECT USING (is_approved = TRUE OR user_id = public.d19_current_user_id() OR public.d19_has_role(ARRAY['admin']));

DROP POLICY IF EXISTS reviews_owner_insert ON public.reviews;
CREATE POLICY reviews_owner_insert ON public.reviews
  FOR INSERT WITH CHECK (user_id = public.d19_current_user_id());

-- Designs & versions: strictly isolated to owner + production/admin staff
DROP POLICY IF EXISTS designs_owner_or_staff ON public.designs;
CREATE POLICY designs_owner_or_staff ON public.designs
  FOR ALL USING (user_id = public.d19_current_user_id() OR public.d19_has_role(ARRAY['admin', 'production_staff']));

DROP POLICY IF EXISTS design_versions_owner_or_staff ON public.design_versions;
CREATE POLICY design_versions_owner_or_staff ON public.design_versions
  FOR ALL USING (
    created_by = public.d19_current_user_id()
    OR EXISTS (SELECT 1 FROM public.designs d WHERE d.id = design_id AND d.user_id = public.d19_current_user_id())
    OR public.d19_has_role(ARRAY['admin', 'production_staff'])
  );

-- Orders, OrderItems, Payments, Shipments: customer sees own, staff sees assigned scopes
DROP POLICY IF EXISTS orders_owner_or_staff ON public.orders;
CREATE POLICY orders_owner_or_staff ON public.orders
  FOR SELECT USING (user_id = public.d19_current_user_id() OR public.d19_has_role(ARRAY['admin', 'order_staff', 'production_staff']));

DROP POLICY IF EXISTS order_items_owner_or_staff ON public.order_items;
CREATE POLICY order_items_owner_or_staff ON public.order_items
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = public.d19_current_user_id())
    OR public.d19_has_role(ARRAY['admin', 'order_staff', 'production_staff'])
  );

DROP POLICY IF EXISTS payments_owner_or_staff ON public.payments;
CREATE POLICY payments_owner_or_staff ON public.payments
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = public.d19_current_user_id())
    OR public.d19_has_role(ARRAY['admin', 'order_staff'])
  );

DROP POLICY IF EXISTS shipments_owner_or_staff ON public.shipments;
CREATE POLICY shipments_owner_or_staff ON public.shipments
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = public.d19_current_user_id())
    OR public.d19_has_role(ARRAY['admin', 'order_staff', 'production_staff'])
  );

-- Notifications: owner only
DROP POLICY IF EXISTS notifications_owner_all ON public.notifications;
CREATE POLICY notifications_owner_all ON public.notifications
  FOR ALL USING (user_id = public.d19_current_user_id() OR public.d19_has_role(ARRAY['admin']));

-- Staff-only internal tables (no customer direct SELECT/WRITE)
DROP POLICY IF EXISTS inventory_staff_all ON public.inventory;
CREATE POLICY inventory_staff_all ON public.inventory
  FOR ALL USING (public.d19_has_role(ARRAY['admin', 'production_staff', 'order_staff']));

DROP POLICY IF EXISTS inventory_movements_staff ON public.inventory_movements;
CREATE POLICY inventory_movements_staff ON public.inventory_movements
  FOR ALL USING (public.d19_has_role(ARRAY['admin', 'production_staff', 'order_staff']));

DROP POLICY IF EXISTS materials_staff ON public.materials;
CREATE POLICY materials_staff ON public.materials
  FOR ALL USING (public.d19_has_role(ARRAY['admin', 'production_staff']));

DROP POLICY IF EXISTS material_movements_staff ON public.material_movements;
CREATE POLICY material_movements_staff ON public.material_movements
  FOR ALL USING (public.d19_has_role(ARRAY['admin', 'production_staff']));

DROP POLICY IF EXISTS production_materials_staff ON public.production_materials;
CREATE POLICY production_materials_staff ON public.production_materials
  FOR ALL USING (public.d19_has_role(ARRAY['admin', 'production_staff']));

DROP POLICY IF EXISTS finished_goods_staff ON public.finished_goods;
CREATE POLICY finished_goods_staff ON public.finished_goods
  FOR ALL USING (public.d19_has_role(ARRAY['admin', 'production_staff', 'order_staff']));

DROP POLICY IF EXISTS stock_reservations_staff ON public.stock_reservations;
CREATE POLICY stock_reservations_staff ON public.stock_reservations
  FOR ALL USING (public.d19_has_role(ARRAY['admin', 'production_staff', 'order_staff']));

DROP POLICY IF EXISTS production_jobs_staff ON public.production_jobs;
CREATE POLICY production_jobs_staff ON public.production_jobs
  FOR ALL USING (public.d19_has_role(ARRAY['admin', 'production_staff', 'order_staff']));

DROP POLICY IF EXISTS production_job_events_staff ON public.production_job_events;
CREATE POLICY production_job_events_staff ON public.production_job_events
  FOR ALL USING (public.d19_has_role(ARRAY['admin', 'production_staff', 'order_staff']));

DROP POLICY IF EXISTS webhook_events_admin_only ON public.payment_webhook_events;
CREATE POLICY webhook_events_admin_only ON public.payment_webhook_events
  FOR ALL USING (public.d19_has_role(ARRAY['admin']));

DROP POLICY IF EXISTS audit_logs_admin_only ON public.audit_logs;
CREATE POLICY audit_logs_admin_only ON public.audit_logs
  FOR SELECT USING (public.d19_has_role(ARRAY['admin']));

DROP POLICY IF EXISTS coupons_active_read ON public.coupons;
CREATE POLICY coupons_active_read ON public.coupons
  FOR SELECT USING (is_active = TRUE OR public.d19_has_role(ARRAY['admin', 'order_staff']));

DROP POLICY IF EXISTS coupon_redemptions_owner_or_staff ON public.coupon_redemptions;
CREATE POLICY coupon_redemptions_owner_or_staff ON public.coupon_redemptions
  FOR SELECT USING (user_id = public.d19_current_user_id() OR public.d19_has_role(ARRAY['admin', 'order_staff']));

-- Atomic transactional function: reserves variant stock with row-level FOR UPDATE lock
CREATE OR REPLACE FUNCTION public.d19_reserve_order_stock(p_order_id UUID)
RETURNS INTEGER AS $$
DECLARE
  item RECORD;
  inv RECORD;
  reserved_count INTEGER := 0;
BEGIN
  FOR item IN
    SELECT oi.id AS order_item_id, oi.variant_id, oi.quantity
    FROM public.order_items oi
    WHERE oi.order_id = p_order_id
    ORDER BY oi.id
  LOOP
    SELECT i.id, i.on_hand, i.reserved
    INTO inv
    FROM public.inventory i
    WHERE i.variant_id = item.variant_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Inventory record missing for variant %', item.variant_id;
    END IF;

    IF (inv.on_hand - inv.reserved) < item.quantity THEN
      RAISE EXCEPTION 'Insufficient stock for variant % (available %, requested %)',
        item.variant_id, (inv.on_hand - inv.reserved), item.quantity;
    END IF;

    UPDATE public.inventory
    SET reserved = reserved + item.quantity
    WHERE id = inv.id;

    INSERT INTO public.stock_reservations (order_id, order_item_id, inventory_id, quantity, status)
    VALUES (p_order_id, item.order_item_id, inv.id, item.quantity, 'RESERVED');

    INSERT INTO public.inventory_movements (inventory_id, movement_type, quantity_delta, reference_type, reference_id, notes)
    VALUES (inv.id, 'RESERVATION', -item.quantity, 'ORDER', p_order_id, 'Reserved during order checkout');

    reserved_count := reserved_count + 1;
  END LOOP;

  RETURN reserved_count;
END;
$$ LANGUAGE plpgsql;

-- Atomic transactional function: confirms paid order idempotently and creates production jobs
CREATE OR REPLACE FUNCTION public.d19_confirm_paid_order(
  p_order_id UUID,
  p_razorpay_payment_id TEXT,
  p_event_id TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  ord RECORD;
  item RECORD;
  new_job_id UUID;
  jobs_created INTEGER := 0;
BEGIN
  IF p_event_id IS NOT NULL THEN
    INSERT INTO public.payment_webhook_events (event_id, event_type, razorpay_payment_id, payload)
    VALUES (p_event_id, 'payment.captured', p_razorpay_payment_id, jsonb_build_object('order_id', p_order_id))
    ON CONFLICT (event_id) DO NOTHING;

    IF NOT FOUND THEN
      RETURN jsonb_build_object('already_processed', TRUE, 'jobs_created', 0);
    END IF;
  END IF;

  SELECT * INTO ord FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order % not found', p_order_id;
  END IF;

  IF ord.payment_status = 'PAID' THEN
    RETURN jsonb_build_object('already_processed', TRUE, 'jobs_created', 0);
  END IF;

  UPDATE public.orders
  SET payment_status = 'PAID',
      status = 'CONFIRMED'
  WHERE id = p_order_id;

  UPDATE public.payments
  SET status = 'CAPTURED',
      razorpay_payment_id = COALESCE(p_razorpay_payment_id, razorpay_payment_id)
  WHERE order_id = p_order_id;

  -- Consume any active stock reservations or reserve on the spot
  IF NOT EXISTS (SELECT 1 FROM public.stock_reservations WHERE order_id = p_order_id AND status = 'RESERVED') THEN
    PERFORM public.d19_reserve_order_stock(p_order_id);
  END IF;

  FOR item IN
    SELECT
      oi.id AS order_item_id,
      oi.product_id,
      oi.variant_id,
      oi.quantity,
      oi.item_type,
      oi.design_snapshot,
      pv.sku,
      pv.size,
      pv.color_name
    FROM public.order_items oi
    JOIN public.product_variants pv ON pv.id = oi.variant_id
    WHERE oi.order_id = p_order_id
  LOOP
    INSERT INTO public.production_jobs (
      order_id, order_item_id, product_id, variant_id, sku, size, color_name, quantity,
      status, front_print_file, back_print_file
    )
    VALUES (
      p_order_id,
      item.order_item_id,
      item.product_id,
      item.variant_id,
      item.sku,
      item.size,
      item.color_name,
      item.quantity,
      CASE WHEN item.item_type = 'CUSTOM' THEN 'DESIGN_REVIEW' ELSE 'STOCK_RESERVED' END,
      item.design_snapshot->'printExports'->>'front',
      item.design_snapshot->'printExports'->>'back'
    )
    ON CONFLICT (order_item_id) DO NOTHING
    RETURNING id INTO new_job_id;

    IF new_job_id IS NOT NULL THEN
      jobs_created := jobs_created + 1;
      INSERT INTO public.production_job_events (production_job_id, from_status, to_status, notes)
      VALUES (
        new_job_id,
        NULL,
        CASE WHEN item.item_type = 'CUSTOM' THEN 'DESIGN_REVIEW' ELSE 'STOCK_RESERVED' END,
        'Auto-created on confirmed Razorpay payment'
      );
    END IF;
  END LOOP;

  RETURN jsonb_build_object('already_processed', FALSE, 'jobs_created', jobs_created);
END;
$$ LANGUAGE plpgsql;

-- Supabase Storage bucket provisioning (safe no-op if Supabase storage schema is absent in local Postgres)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.schemata WHERE schema_name = 'storage') THEN
    INSERT INTO storage.buckets (id, name, public)
    VALUES
      ('product-images', 'product-images', TRUE),
      ('customer-uploads', 'customer-uploads', FALSE),
      ('production-exports', 'production-exports', FALSE)
    ON CONFLICT (id) DO NOTHING;
  END IF;
END $$;
