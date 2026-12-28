-- database/tests/schema-and-rls.sql
-- Verifies constraints, transactional reservation, idempotent webhook processing, anti-self-escalation & RLS isolation

BEGIN;

-- Create two synthetic profiles (customer A & customer B + admin)
INSERT INTO public.profiles (id, email, full_name, role)
VALUES
  ('11111111-1111-1111-1111-111111111111', 'cust_a_test@district19.in', 'Customer A', 'customer'),
  ('22222222-2222-2222-2222-222222222222', 'cust_b_test@district19.in', 'Customer B', 'customer'),
  ('99999999-9999-9999-9999-999999999999', 'admin_test@district19.in', 'Admin User', 'admin')
ON CONFLICT (email) DO NOTHING;

-- Test 1: Anti-self-role-escalation trigger blocks customer upgrading own role
DO $$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
  BEGIN
    UPDATE public.profiles SET role = 'admin' WHERE id = '11111111-1111-1111-1111-111111111111';
    RAISE EXCEPTION 'Expected self role escalation to fail!';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM NOT LIKE '%administrator%' THEN
      RAISE;
    END IF;
  END;
END $$;

-- Reset to superuser context for order + RPC verification
RESET request.jwt.claim.sub;

-- Test 2: Order confirmation + idempotent duplicate webhook handling + production job creation
DO $$
DECLARE
  v_prod_id UUID;
  v_var_id UUID;
  v_order_id UUID;
  v_item_id UUID;
  v_first_res JSONB;
  v_dup_res JSONB;
  v_reserved_after INTEGER;
  v_jobs_count INTEGER;
BEGIN
  SELECT p.id, pv.id INTO v_prod_id, v_var_id
  FROM public.products p
  JOIN public.product_variants pv ON pv.product_id = p.id
  WHERE p.slug = 'oversized-tee'
  LIMIT 1;

  INSERT INTO public.orders (user_id, subtotal_inr, shipping_inr, total_inr, shipping_address)
  VALUES ('11111111-1111-1111-1111-111111111111', 1198.00, 0.00, 1198.00, '{"fullName":"Customer A","city":"Chennai"}'::jsonb)
  RETURNING id INTO v_order_id;

  INSERT INTO public.order_items (order_id, product_id, variant_id, item_type, quantity, unit_price_inr, line_total_inr, product_snapshot)
  VALUES (v_order_id, v_prod_id, v_var_id, 'CUSTOM', 2, 599.00, 1198.00, '{"name":"Oversized Tee"}'::jsonb)
  RETURNING id INTO v_item_id;

  INSERT INTO public.payments (order_id, razorpay_order_id, amount_inr)
  VALUES (v_order_id, 'order_test_001', 1198.00);

  v_first_res := public.d19_confirm_paid_order(v_order_id, 'pay_test_001', 'evt_unique_001');
  IF (v_first_res->>'already_processed')::boolean IS NOT FALSE OR (v_first_res->>'jobs_created')::int <> 1 THEN
    RAISE EXCEPTION 'First confirmation failed: %', v_first_res;
  END IF;

  -- Duplicate webhook call with same event ID must be an idempotent no-op
  v_dup_res := public.d19_confirm_paid_order(v_order_id, 'pay_test_001', 'evt_unique_001');
  IF (v_dup_res->>'already_processed')::boolean IS NOT TRUE OR (v_dup_res->>'jobs_created')::int <> 0 THEN
    RAISE EXCEPTION 'Duplicate confirmation was not idempotent: %', v_dup_res;
  END IF;

  SELECT reserved INTO v_reserved_after FROM public.inventory WHERE variant_id = v_var_id;
  SELECT count(*) INTO v_jobs_count FROM public.production_jobs WHERE order_id = v_order_id;
  IF v_reserved_after < 2 OR v_jobs_count <> 1 THEN
    RAISE EXCEPTION 'Unexpected reserved (%) or jobs count (%)', v_reserved_after, v_jobs_count;
  END IF;
END $$;

-- Test 3: RLS isolation verified using a non-superuser role
DO $$
DECLARE
  v_visible_orders INTEGER;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'd19_authenticated') THEN
    CREATE ROLE d19_authenticated NOLOGIN;
  END IF;
  GRANT USAGE ON SCHEMA public TO d19_authenticated;
  GRANT SELECT ON public.orders, public.designs, public.inventory TO d19_authenticated;

  SET LOCAL ROLE d19_authenticated;
  PERFORM set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);

  -- Customer B must see 0 of Customer A's orders
  SELECT count(*) INTO v_visible_orders FROM public.orders WHERE user_id = '11111111-1111-1111-1111-111111111111';
  IF v_visible_orders <> 0 THEN
    RAISE EXCEPTION 'RLS leak: Customer B saw % of Customer A orders', v_visible_orders;
  END IF;

  -- Customer B must see 0 internal inventory rows
  SELECT count(*) INTO v_visible_orders FROM public.inventory;
  IF v_visible_orders <> 0 THEN
    RAISE EXCEPTION 'RLS leak: Customer B saw % inventory rows', v_visible_orders;
  END IF;
END $$;

ROLLBACK;
