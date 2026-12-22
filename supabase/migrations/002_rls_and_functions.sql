-- ============================================================================
-- NFC Code — RLS Policies, Auth Triggers & Atomic RPC Functions (Migration 002)
-- ============================================================================

-- Private schema for internal security helpers (not exposed via PostgREST)
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated;

-- Admin check without RLS recursion on public.profiles
CREATE OR REPLACE FUNCTION private.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = (SELECT auth.uid())
      AND role = 'admin'
      AND is_active = true
  );
$$;

REVOKE ALL ON FUNCTION private.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.is_admin() TO authenticated;

-- Auto-create profile when a new auth user signs up.
-- NOTE: New users default to 'customer' unless promoted to 'admin' by an existing admin or SQL bootstrap.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(
      NEW.raw_user_meta_data->>'full_name',
      NEW.raw_user_meta_data->>'name',
      split_part(COALESCE(NEW.email, 'User'), '@', 1)
    ),
    COALESCE(
      NEW.raw_user_meta_data->>'avatar_url',
      NEW.raw_user_meta_data->>'picture'
    ),
    'customer'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- Atomic Bulk Card Generation RPC (Admin-Only)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.generate_card_batch(
  p_batch_name text,
  p_quantity integer,
  p_card_type text DEFAULT 'website_redirect',
  p_prefix text DEFAULT 'NFC',
  p_base_url text DEFAULT 'http://localhost:3000',
  p_notes text DEFAULT NULL,
  p_qr_options jsonb DEFAULT '{}'::jsonb
)
RETURNS TABLE (
  batch_id uuid,
  batch_code text,
  generated_count integer,
  first_card_code text,
  last_card_code text
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
  v_batch_id uuid;
  v_batch_code text;
  v_clean_prefix text;
  v_clean_base_url text;
  v_seq bigint;
  v_start_seq bigint;
  v_end_seq bigint;
  v_card_code text;
  v_first_code text;
  v_last_code text;
  v_card_id uuid;
  i integer;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL OR NOT private.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized: admin privileges required';
  END IF;

  IF p_quantity IS NULL OR p_quantity < 1 OR p_quantity > 1000 THEN
    RAISE EXCEPTION 'Quantity must be between 1 and 1000';
  END IF;

  v_clean_prefix := upper(regexp_replace(coalesce(nullif(trim(p_prefix), ''), 'NFC'), '[^A-Za-z0-9]', '', 'g'));
  IF length(v_clean_prefix) = 0 THEN
    v_clean_prefix := 'NFC';
  END IF;

  v_clean_base_url := rtrim(coalesce(nullif(trim(p_base_url), ''), 'http://localhost:3000'), '/');
  v_batch_code := 'BATCH-' || lpad(nextval('public.batch_code_seq')::text, 5, '0');

  INSERT INTO public.card_batches (
    batch_code, name, card_type, prefix, quantity,
    start_sequence, end_sequence, notes, created_by
  )
  VALUES (
    v_batch_code,
    coalesce(nullif(trim(p_batch_name), ''), v_batch_code),
    p_card_type,
    v_clean_prefix,
    p_quantity,
    0,
    0,
    p_notes,
    v_user_id
  )
  RETURNING id INTO v_batch_id;

  FOR i IN 1..p_quantity LOOP
    v_seq := nextval('public.card_code_seq');
    IF i = 1 THEN
      v_start_seq := v_seq;
    END IF;
    v_end_seq := v_seq;

    v_card_code := v_clean_prefix || '-' || lpad(v_seq::text, 6, '0');
    IF i = 1 THEN
      v_first_code := v_card_code;
    END IF;
    v_last_code := v_card_code;

    INSERT INTO public.cards (
      card_code,
      batch_id,
      card_type,
      status,
      permanent_url,
      nfc_tracking_url,
      qr_options,
      created_by
    )
    VALUES (
      v_card_code,
      v_batch_id,
      p_card_type,
      'generated',
      v_clean_base_url || '/c/' || v_card_code,
      v_clean_base_url || '/c/' || v_card_code || '?src=nfc',
      coalesce(p_qr_options, '{}'::jsonb),
      v_user_id
    )
    RETURNING id INTO v_card_id;

    INSERT INTO public.card_activity_logs (
      card_id, card_code, actor_id, action, summary, metadata
    )
    VALUES (
      v_card_id,
      v_card_code,
      v_user_id,
      'qr_generated',
      'Generated QR card ' || v_card_code || ' in ' || v_batch_code,
      jsonb_build_object('batch_code', v_batch_code, 'card_type', p_card_type)
    );
  END LOOP;

  UPDATE public.card_batches
  SET start_sequence = v_start_seq,
      end_sequence = v_end_seq
  WHERE id = v_batch_id;

  RETURN QUERY
  SELECT v_batch_id, v_batch_code, p_quantity, v_first_code, v_last_code;
END;
$$;

-- Helper functions for sequential order and invoice numbers
CREATE OR REPLACE FUNCTION public.generate_order_number()
RETURNS text
LANGUAGE sql
SECURITY INVOKER
AS $$
  SELECT 'ORD-' || lpad(nextval('public.order_number_seq')::text, 6, '0');
$$;

CREATE OR REPLACE FUNCTION public.generate_invoice_number()
RETURNS text
LANGUAGE sql
SECURITY INVOKER
AS $$
  SELECT 'INV-' || lpad(nextval('public.invoice_number_seq')::text, 6, '0');
$$;

-- ============================================================================
-- Enable Row Level Security on ALL 15 tables
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.card_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.landing_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.landing_page_buttons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.card_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.card_destinations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.card_scan_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.card_activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- RLS Policies
-- ============================================================================

-- 1. profiles
CREATE POLICY "Users can view own profile or admins view all"
  ON public.profiles FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = id OR private.is_admin());

CREATE POLICY "Users can update own non-privileged profile fields"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = id)
  WITH CHECK (
    (SELECT auth.uid()) = id
    AND role = (SELECT role FROM public.profiles WHERE id = (SELECT auth.uid()))
  );

CREATE POLICY "Admins can manage all profiles"
  ON public.profiles FOR ALL
  TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

-- 2. card_batches (Admin only)
CREATE POLICY "Admins manage card_batches"
  ON public.card_batches FOR ALL
  TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

-- 3. customers (Admin full access; future multi-tenant owner read)
CREATE POLICY "Admins manage customers"
  ON public.customers FOR ALL
  TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

CREATE POLICY "Future tenant owners view own customer record"
  ON public.customers FOR SELECT
  TO authenticated
  USING (owner_profile_id = (SELECT auth.uid()));

-- 4. landing_pages (Published pages are publicly readable; Admins manage all)
CREATE POLICY "Anon can view published landing pages"
  ON public.landing_pages FOR SELECT
  TO anon
  USING (is_published = true);

CREATE POLICY "Authenticated view published or admin all landing pages"
  ON public.landing_pages FOR SELECT
  TO authenticated
  USING (is_published = true OR private.is_admin());

CREATE POLICY "Admins manage landing pages"
  ON public.landing_pages FOR ALL
  TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

-- 5. landing_page_buttons (Visible buttons on published pages are publicly readable)
CREATE POLICY "Anon can view buttons of published landing pages"
  ON public.landing_page_buttons FOR SELECT
  TO anon
  USING (
    is_visible = true
    AND EXISTS (
      SELECT 1 FROM public.landing_pages lp
      WHERE lp.id = landing_page_id AND lp.is_published = true
    )
  );

CREATE POLICY "Authenticated can view buttons of published landing pages"
  ON public.landing_page_buttons FOR SELECT
  TO authenticated
  USING (
    private.is_admin()
    OR (
      is_visible = true
      AND EXISTS (
        SELECT 1 FROM public.landing_pages lp
        WHERE lp.id = landing_page_id AND lp.is_published = true
      )
    )
  );

CREATE POLICY "Admins manage landing page buttons"
  ON public.landing_page_buttons FOR ALL
  TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

-- 6. cards (Admin full access; public routing reads via server-side service role)
CREATE POLICY "Admins manage cards"
  ON public.cards FOR ALL
  TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

-- 7. card_assignments (Admin only)
CREATE POLICY "Admins manage card_assignments"
  ON public.card_assignments FOR ALL
  TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

-- 8. card_destinations (Admin only; public routing reads via server-side service role)
CREATE POLICY "Admins manage card_destinations"
  ON public.card_destinations FOR ALL
  TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

-- 9. card_scan_events (Admin read/delete; inserts done server-side)
CREATE POLICY "Admins manage card_scan_events"
  ON public.card_scan_events FOR ALL
  TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

-- 10. orders (Admin only)
CREATE POLICY "Admins manage orders"
  ON public.orders FOR ALL
  TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

-- 11. order_items (Admin only)
CREATE POLICY "Admins manage order_items"
  ON public.order_items FOR ALL
  TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

-- 12. payments (Admin only)
CREATE POLICY "Admins manage payments"
  ON public.payments FOR ALL
  TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

-- 13. invoices (Admin only)
CREATE POLICY "Admins manage invoices"
  ON public.invoices FOR ALL
  TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

-- 14. card_activity_logs (Admin only)
CREATE POLICY "Admins manage card_activity_logs"
  ON public.card_activity_logs FOR ALL
  TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

-- 15. platform_settings (Admin only)
CREATE POLICY "Admins manage platform_settings"
  ON public.platform_settings FOR ALL
  TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

-- Grant schema usage to anon and authenticated for exposed public tables
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON public.landing_pages, public.landing_page_buttons TO anon;
GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
