-- ============================================================================
-- NFC Code — Initial Database Schema (Migration 001)
-- Dynamic QR & NFC Card Management SaaS Platform
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Sequences for human-readable sequential identifiers
CREATE SEQUENCE IF NOT EXISTS public.card_code_seq START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public.batch_code_seq START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public.order_number_seq START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS public.invoice_number_seq START WITH 1 INCREMENT BY 1;

-- Updated-at trigger helper
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 1. profiles (linked to auth.users; future-ready for multi-tenant SaaS)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  full_name text NOT NULL DEFAULT 'Platform Admin',
  phone text,
  avatar_url text,
  role text NOT NULL DEFAULT 'customer' CHECK (role IN ('admin', 'staff', 'customer')),
  organization_name text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. card_batches
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.card_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_code text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  card_type text NOT NULL DEFAULT 'website_redirect' CHECK (
    card_type IN (
      'google_review',
      'digital_menu',
      'digital_business_card',
      'website_redirect',
      'custom_link',
      'landing_page'
    )
  ),
  prefix text NOT NULL DEFAULT 'NFC',
  quantity integer NOT NULL CHECK (quantity > 0 AND quantity <= 5000),
  start_sequence bigint NOT NULL,
  end_sequence bigint NOT NULL,
  printed_count integer NOT NULL DEFAULT 0 CHECK (printed_count >= 0),
  notes text,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_card_batches_created_at ON public.card_batches(created_at DESC);
DROP TRIGGER IF EXISTS trg_card_batches_updated_at ON public.card_batches;
CREATE TRIGGER trg_card_batches_updated_at
  BEFORE UPDATE ON public.card_batches
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. customers
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_name text NOT NULL,
  business_name text NOT NULL,
  business_type text NOT NULL DEFAULT 'Other' CHECK (
    business_type IN (
      'Restaurant',
      'Café',
      'Hotel',
      'Retail Store',
      'Salon',
      'Supplier',
      'Professional',
      'Other'
    )
  ),
  phone text,
  email text,
  address text,
  city text,
  state text,
  website text,
  google_business_url text,
  notes text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  owner_profile_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_customers_status ON public.customers(status);
CREATE INDEX IF NOT EXISTS idx_customers_business_type ON public.customers(business_type);
CREATE INDEX IF NOT EXISTS idx_customers_created_at ON public.customers(created_at DESC);
DROP TRIGGER IF EXISTS trg_customers_updated_at ON public.customers;
CREATE TRIGGER trg_customers_updated_at
  BEFORE UPDATE ON public.customers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. landing_pages
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.landing_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  business_name text NOT NULL,
  business_description text,
  logo_url text,
  cover_image_url text,
  brand_color text NOT NULL DEFAULT '#4F46E5',
  accent_color text NOT NULL DEFAULT '#0F172A',
  background_theme text NOT NULL DEFAULT 'minimal_light' CHECK (
    background_theme IN ('minimal_light', 'slate_dark', 'warm_cafe', 'indigo_glass', 'emerald_fresh')
  ),
  card_type text NOT NULL DEFAULT 'landing_page' CHECK (
    card_type IN (
      'google_review',
      'digital_menu',
      'digital_business_card',
      'website_redirect',
      'custom_link',
      'landing_page'
    )
  ),
  content_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_published boolean NOT NULL DEFAULT true,
  customer_id uuid REFERENCES public.customers(id) ON DELETE SET NULL,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  view_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_landing_pages_slug ON public.landing_pages(slug);
CREATE INDEX IF NOT EXISTS idx_landing_pages_customer ON public.landing_pages(customer_id);
DROP TRIGGER IF EXISTS trg_landing_pages_updated_at ON public.landing_pages;
CREATE TRIGGER trg_landing_pages_updated_at
  BEFORE UPDATE ON public.landing_pages
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. landing_page_buttons
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.landing_page_buttons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  landing_page_id uuid NOT NULL REFERENCES public.landing_pages(id) ON DELETE CASCADE,
  button_type text NOT NULL DEFAULT 'website' CHECK (
    button_type IN (
      'website',
      'whatsapp',
      'phone',
      'instagram',
      'google_review',
      'google_maps',
      'digital_menu',
      'booking',
      'linkedin',
      'email',
      'custom'
    )
  ),
  label text NOT NULL,
  url text NOT NULL,
  icon text,
  sort_order integer NOT NULL DEFAULT 0,
  is_visible boolean NOT NULL DEFAULT true,
  click_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_landing_page_buttons_page_order
  ON public.landing_page_buttons(landing_page_id, sort_order);
DROP TRIGGER IF EXISTS trg_landing_page_buttons_updated_at ON public.landing_page_buttons;
CREATE TRIGGER trg_landing_page_buttons_updated_at
  BEFORE UPDATE ON public.landing_page_buttons
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 6. cards
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  card_code text NOT NULL UNIQUE,
  batch_id uuid REFERENCES public.card_batches(id) ON DELETE SET NULL,
  customer_id uuid REFERENCES public.customers(id) ON DELETE SET NULL,
  card_type text NOT NULL DEFAULT 'website_redirect' CHECK (
    card_type IN (
      'google_review',
      'digital_menu',
      'digital_business_card',
      'website_redirect',
      'custom_link',
      'landing_page'
    )
  ),
  status text NOT NULL DEFAULT 'generated' CHECK (
    status IN (
      'generated',
      'printed',
      'blank',
      'configured',
      'activated',
      'nfc_written',
      'tested',
      'ready_for_sale',
      'sold',
      'suspended',
      'deactivated',
      'archived'
    )
  ),
  permanent_url text NOT NULL,
  nfc_tracking_url text NOT NULL,
  nfc_status text NOT NULL DEFAULT 'not_written' CHECK (
    nfc_status IN ('not_written', 'written', 'tested', 'ready')
  ),
  is_printed boolean NOT NULL DEFAULT false,
  printed_at timestamptz,
  activated_at timestamptz,
  sold_at timestamptz,
  activation_token_hash text,
  activation_token_expires_at timestamptz,
  qr_options jsonb NOT NULL DEFAULT '{}'::jsonb,
  notes text,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cards_card_code ON public.cards(card_code);
CREATE INDEX IF NOT EXISTS idx_cards_status ON public.cards(status);
CREATE INDEX IF NOT EXISTS idx_cards_batch_id ON public.cards(batch_id);
CREATE INDEX IF NOT EXISTS idx_cards_customer_id ON public.cards(customer_id);
CREATE INDEX IF NOT EXISTS idx_cards_created_at ON public.cards(created_at DESC);
DROP TRIGGER IF EXISTS trg_cards_updated_at ON public.cards;
CREATE TRIGGER trg_cards_updated_at
  BEFORE UPDATE ON public.cards
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 7. card_assignments
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.card_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id uuid NOT NULL REFERENCES public.cards(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  assigned_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  unassigned_at timestamptz,
  is_current boolean NOT NULL DEFAULT true,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_card_assignments_card ON public.card_assignments(card_id);
CREATE INDEX IF NOT EXISTS idx_card_assignments_customer ON public.card_assignments(customer_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_card_assignments_current
  ON public.card_assignments(card_id) WHERE is_current = true;
DROP TRIGGER IF EXISTS trg_card_assignments_updated_at ON public.card_assignments;
CREATE TRIGGER trg_card_assignments_updated_at
  BEFORE UPDATE ON public.card_assignments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 8. card_destinations
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.card_destinations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id uuid NOT NULL REFERENCES public.cards(id) ON DELETE CASCADE,
  destination_type text NOT NULL DEFAULT 'external_url' CHECK (
    destination_type IN ('external_url', 'landing_page')
  ),
  destination_url text,
  landing_page_id uuid REFERENCES public.landing_pages(id) ON DELETE SET NULL,
  is_active boolean NOT NULL DEFAULT true,
  require_confirmation boolean NOT NULL DEFAULT false,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_destination_target CHECK (
    (destination_type = 'external_url' AND destination_url IS NOT NULL AND length(trim(destination_url)) > 0)
    OR (destination_type = 'landing_page' AND landing_page_id IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_card_destinations_card ON public.card_destinations(card_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_card_destinations_active
  ON public.card_destinations(card_id) WHERE is_active = true;
DROP TRIGGER IF EXISTS trg_card_destinations_updated_at ON public.card_destinations;
CREATE TRIGGER trg_card_destinations_updated_at
  BEFORE UPDATE ON public.card_destinations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 9. card_scan_events
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.card_scan_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id uuid NOT NULL REFERENCES public.cards(id) ON DELETE CASCADE,
  card_code text NOT NULL,
  customer_id uuid REFERENCES public.customers(id) ON DELETE SET NULL,
  event_type text NOT NULL DEFAULT 'redirect' CHECK (
    event_type IN ('qr_scan', 'nfc_tap', 'direct_visit', 'redirect', 'landing_view')
  ),
  traffic_source text NOT NULL DEFAULT 'direct' CHECK (
    traffic_source IN ('qr', 'nfc', 'direct')
  ),
  device_type text NOT NULL DEFAULT 'unknown' CHECK (
    device_type IN ('mobile', 'tablet', 'desktop', 'unknown')
  ),
  browser text,
  os text,
  referrer text,
  visitor_hash text,
  landing_page_id uuid REFERENCES public.landing_pages(id) ON DELETE SET NULL,
  scanned_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_scan_events_card_id ON public.card_scan_events(card_id);
CREATE INDEX IF NOT EXISTS idx_scan_events_customer_id ON public.card_scan_events(customer_id);
CREATE INDEX IF NOT EXISTS idx_scan_events_scanned_at ON public.card_scan_events(scanned_at DESC);
CREATE INDEX IF NOT EXISTS idx_scan_events_source ON public.card_scan_events(traffic_source);
DROP TRIGGER IF EXISTS trg_card_scan_events_updated_at ON public.card_scan_events;
CREATE TRIGGER trg_card_scan_events_updated_at
  BEFORE UPDATE ON public.card_scan_events
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 10. orders
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text NOT NULL UNIQUE,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'confirmed' CHECK (
    status IN ('draft', 'confirmed', 'completed', 'cancelled')
  ),
  payment_status text NOT NULL DEFAULT 'pending' CHECK (
    payment_status IN ('pending', 'paid', 'partially_paid', 'refunded')
  ),
  delivery_status text NOT NULL DEFAULT 'processing' CHECK (
    delivery_status IN ('processing', 'ready', 'shipped', 'delivered')
  ),
  subtotal numeric(12,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  discount numeric(12,2) NOT NULL DEFAULT 0 CHECK (discount >= 0),
  tax numeric(12,2) NOT NULL DEFAULT 0 CHECK (tax >= 0),
  total numeric(12,2) NOT NULL DEFAULT 0 CHECK (total >= 0),
  notes text,
  ordered_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_orders_customer ON public.orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_orders_ordered_at ON public.orders(ordered_at DESC);
DROP TRIGGER IF EXISTS trg_orders_updated_at ON public.orders;
CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 11. order_items
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  card_id uuid REFERENCES public.cards(id) ON DELETE SET NULL,
  card_type text NOT NULL,
  description text NOT NULL,
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit_price numeric(12,2) NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
  discount numeric(12,2) NOT NULL DEFAULT 0 CHECK (discount >= 0),
  line_total numeric(12,2) NOT NULL DEFAULT 0 CHECK (line_total >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_card ON public.order_items(card_id);
DROP TRIGGER IF EXISTS trg_order_items_updated_at ON public.order_items;
CREATE TRIGGER trg_order_items_updated_at
  BEFORE UPDATE ON public.order_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 12. payments
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  amount numeric(12,2) NOT NULL CHECK (amount >= 0),
  payment_method text NOT NULL DEFAULT 'upi' CHECK (
    payment_method IN ('cash', 'upi', 'bank_transfer', 'card', 'other')
  ),
  status text NOT NULL DEFAULT 'paid' CHECK (
    status IN ('pending', 'paid', 'partially_paid', 'refunded')
  ),
  reference_number text,
  paid_at timestamptz NOT NULL DEFAULT now(),
  notes text,
  recorded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payments_order ON public.payments(order_id);
DROP TRIGGER IF EXISTS trg_payments_updated_at ON public.payments;
CREATE TRIGGER trg_payments_updated_at
  BEFORE UPDATE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 13. invoices
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number text NOT NULL UNIQUE,
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  issue_date date NOT NULL DEFAULT CURRENT_DATE,
  due_date date,
  subtotal numeric(12,2) NOT NULL DEFAULT 0,
  discount numeric(12,2) NOT NULL DEFAULT 0,
  tax numeric(12,2) NOT NULL DEFAULT 0,
  total numeric(12,2) NOT NULL DEFAULT 0,
  amount_paid numeric(12,2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'unpaid' CHECK (
    status IN ('unpaid', 'paid', 'partially_paid', 'refunded', 'void')
  ),
  notes text,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_invoices_order ON public.invoices(order_id);
CREATE INDEX IF NOT EXISTS idx_invoices_customer ON public.invoices(customer_id);
DROP TRIGGER IF EXISTS trg_invoices_updated_at ON public.invoices;
CREATE TRIGGER trg_invoices_updated_at
  BEFORE UPDATE ON public.invoices
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 14. card_activity_logs
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.card_activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id uuid REFERENCES public.cards(id) ON DELETE CASCADE,
  card_code text,
  customer_id uuid REFERENCES public.customers(id) ON DELETE SET NULL,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  action text NOT NULL CHECK (
    action IN (
      'qr_generated',
      'batch_generated',
      'card_printed',
      'card_activated',
      'url_updated',
      'card_assigned',
      'card_deactivated',
      'card_reactivated',
      'card_archived',
      'card_sold',
      'nfc_written',
      'nfc_tested',
      'nfc_ready',
      'status_changed',
      'activation_token_issued'
    )
  ),
  summary text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_card ON public.card_activity_logs(card_id);
CREATE INDEX IF NOT EXISTS idx_activity_logs_created ON public.card_activity_logs(created_at DESC);
DROP TRIGGER IF EXISTS trg_card_activity_logs_updated_at ON public.card_activity_logs;
CREATE TRIGGER trg_card_activity_logs_updated_at
  BEFORE UPDATE ON public.card_activity_logs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 15. platform_settings (singleton config row)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.platform_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  platform_name text NOT NULL DEFAULT 'NFC Code',
  logo_url text,
  primary_domain text NOT NULL DEFAULT 'http://localhost:3000',
  qr_foreground_color text NOT NULL DEFAULT '#0F172A',
  qr_background_color text NOT NULL DEFAULT '#FFFFFF',
  qr_include_logo boolean NOT NULL DEFAULT false,
  default_landing_theme text NOT NULL DEFAULT 'minimal_light',
  card_id_prefix text NOT NULL DEFAULT 'NFC',
  default_card_type text NOT NULL DEFAULT 'website_redirect',
  require_redirect_confirmation boolean NOT NULL DEFAULT false,
  track_analytics boolean NOT NULL DEFAULT true,
  anonymize_visitors boolean NOT NULL DEFAULT true,
  currency_code text NOT NULL DEFAULT 'INR',
  currency_symbol text NOT NULL DEFAULT '₹',
  business_address text,
  business_email text,
  business_phone text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_platform_settings_updated_at ON public.platform_settings;
CREATE TRIGGER trg_platform_settings_updated_at
  BEFORE UPDATE ON public.platform_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.platform_settings (id) VALUES (1)
ON CONFLICT (id) DO NOTHING;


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
DROP POLICY IF EXISTS "Users can view own profile or admins view all" ON public.profiles;
CREATE POLICY "Users can view own profile or admins view all"
  ON public.profiles FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = id OR private.is_admin());

DROP POLICY IF EXISTS "Users can update own non-privileged profile fields" ON public.profiles;
CREATE POLICY "Users can update own non-privileged profile fields"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = id)
  WITH CHECK (
    (SELECT auth.uid()) = id
    AND role = (SELECT role FROM public.profiles WHERE id = (SELECT auth.uid()))
  );

DROP POLICY IF EXISTS "Admins can manage all profiles" ON public.profiles;
CREATE POLICY "Admins can manage all profiles"
  ON public.profiles FOR ALL
  TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

-- 2. card_batches (Admin only)
DROP POLICY IF EXISTS "Admins manage card_batches" ON public.card_batches;
CREATE POLICY "Admins manage card_batches"
  ON public.card_batches FOR ALL
  TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

-- 3. customers (Admin full access; future multi-tenant owner read)
DROP POLICY IF EXISTS "Admins manage customers" ON public.customers;
CREATE POLICY "Admins manage customers"
  ON public.customers FOR ALL
  TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

DROP POLICY IF EXISTS "Future tenant owners view own customer record" ON public.customers;
CREATE POLICY "Future tenant owners view own customer record"
  ON public.customers FOR SELECT
  TO authenticated
  USING (owner_profile_id = (SELECT auth.uid()));

-- 4. landing_pages (Published pages are publicly readable; Admins manage all)
DROP POLICY IF EXISTS "Anon can view published landing pages" ON public.landing_pages;
CREATE POLICY "Anon can view published landing pages"
  ON public.landing_pages FOR SELECT
  TO anon
  USING (is_published = true);

DROP POLICY IF EXISTS "Authenticated view published or admin all landing pages" ON public.landing_pages;
CREATE POLICY "Authenticated view published or admin all landing pages"
  ON public.landing_pages FOR SELECT
  TO authenticated
  USING (is_published = true OR private.is_admin());

DROP POLICY IF EXISTS "Admins manage landing pages" ON public.landing_pages;
CREATE POLICY "Admins manage landing pages"
  ON public.landing_pages FOR ALL
  TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

-- 5. landing_page_buttons (Visible buttons on published pages are publicly readable)
DROP POLICY IF EXISTS "Anon can view buttons of published landing pages" ON public.landing_page_buttons;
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

DROP POLICY IF EXISTS "Authenticated can view buttons of published landing pages" ON public.landing_page_buttons;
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

DROP POLICY IF EXISTS "Admins manage landing page buttons" ON public.landing_page_buttons;
CREATE POLICY "Admins manage landing page buttons"
  ON public.landing_page_buttons FOR ALL
  TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

-- 6. cards (Admin full access; public routing reads via server-side service role)
DROP POLICY IF EXISTS "Admins manage cards" ON public.cards;
CREATE POLICY "Admins manage cards"
  ON public.cards FOR ALL
  TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

-- 7. card_assignments (Admin only)
DROP POLICY IF EXISTS "Admins manage card_assignments" ON public.card_assignments;
CREATE POLICY "Admins manage card_assignments"
  ON public.card_assignments FOR ALL
  TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

-- 8. card_destinations (Admin only; public routing reads via server-side service role)
DROP POLICY IF EXISTS "Admins manage card_destinations" ON public.card_destinations;
CREATE POLICY "Admins manage card_destinations"
  ON public.card_destinations FOR ALL
  TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

-- 9. card_scan_events (Admin read/delete; inserts done server-side)
DROP POLICY IF EXISTS "Admins manage card_scan_events" ON public.card_scan_events;
CREATE POLICY "Admins manage card_scan_events"
  ON public.card_scan_events FOR ALL
  TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

-- 10. orders (Admin only)
DROP POLICY IF EXISTS "Admins manage orders" ON public.orders;
CREATE POLICY "Admins manage orders"
  ON public.orders FOR ALL
  TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

-- 11. order_items (Admin only)
DROP POLICY IF EXISTS "Admins manage order_items" ON public.order_items;
CREATE POLICY "Admins manage order_items"
  ON public.order_items FOR ALL
  TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

-- 12. payments (Admin only)
DROP POLICY IF EXISTS "Admins manage payments" ON public.payments;
CREATE POLICY "Admins manage payments"
  ON public.payments FOR ALL
  TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

-- 13. invoices (Admin only)
DROP POLICY IF EXISTS "Admins manage invoices" ON public.invoices;
CREATE POLICY "Admins manage invoices"
  ON public.invoices FOR ALL
  TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

-- 14. card_activity_logs (Admin only)
DROP POLICY IF EXISTS "Admins manage card_activity_logs" ON public.card_activity_logs;
CREATE POLICY "Admins manage card_activity_logs"
  ON public.card_activity_logs FOR ALL
  TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());

-- 15. platform_settings (Admin only)
DROP POLICY IF EXISTS "Admins manage platform_settings" ON public.platform_settings;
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


-- ============================================================================
-- NFC Code — Storage Buckets & Policies (Migration 003)
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'nfc-assets',
  'nfc-assets',
  true,
  5242880,
  ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']
)
ON CONFLICT (id) DO NOTHING;

-- Public read access for landing page logos, menu food images, and QR branding assets
DROP POLICY IF EXISTS "Public read access for nfc-assets" ON storage.objects;
CREATE POLICY "Public read access for nfc-assets"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'nfc-assets');

-- Admin-only upload, update, and delete on nfc-assets (including upsert requirement: INSERT + SELECT + UPDATE)
DROP POLICY IF EXISTS "Admins can upload to nfc-assets" ON storage.objects;
CREATE POLICY "Admins can upload to nfc-assets"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'nfc-assets' AND private.is_admin());

DROP POLICY IF EXISTS "Admins can update nfc-assets" ON storage.objects;
CREATE POLICY "Admins can update nfc-assets"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'nfc-assets' AND private.is_admin())
  WITH CHECK (bucket_id = 'nfc-assets' AND private.is_admin());

DROP POLICY IF EXISTS "Admins can delete nfc-assets" ON storage.objects;
CREATE POLICY "Admins can delete nfc-assets"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'nfc-assets' AND private.is_admin());
