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

CREATE TRIGGER trg_platform_settings_updated_at
  BEFORE UPDATE ON public.platform_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.platform_settings (id) VALUES (1)
ON CONFLICT (id) DO NOTHING;
