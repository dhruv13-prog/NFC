export type UserRole = "admin" | "staff" | "customer";

export type CardType =
  | "google_review"
  | "digital_menu"
  | "digital_business_card"
  | "website_redirect"
  | "custom_link"
  | "landing_page";

export type CardStatus =
  | "generated"
  | "printed"
  | "blank"
  | "configured"
  | "activated"
  | "nfc_written"
  | "tested"
  | "ready_for_sale"
  | "sold"
  | "suspended"
  | "deactivated"
  | "archived";

export type NfcStatus = "not_written" | "written" | "tested" | "ready";

export type BusinessType =
  | "Restaurant"
  | "Café"
  | "Hotel"
  | "Retail Store"
  | "Salon"
  | "Supplier"
  | "Professional"
  | "Other";

export type LandingTheme =
  | "minimal_light"
  | "slate_dark"
  | "warm_cafe"
  | "indigo_glass"
  | "emerald_fresh";

export type ButtonType =
  | "website"
  | "whatsapp"
  | "phone"
  | "instagram"
  | "google_review"
  | "google_maps"
  | "digital_menu"
  | "booking"
  | "linkedin"
  | "email"
  | "custom";

export type OrderStatus = "draft" | "confirmed" | "completed" | "cancelled";
export type PaymentStatus = "pending" | "paid" | "partially_paid" | "refunded";
export type DeliveryStatus = "processing" | "ready" | "shipped" | "delivered";
export type PaymentMethod = "cash" | "upi" | "bank_transfer" | "card" | "other";

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  avatar_url: string | null;
  role: UserRole;
  organization_name: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CardBatch {
  id: string;
  batch_code: string;
  name: string;
  description: string | null;
  card_type: CardType;
  prefix: string;
  quantity: number;
  start_sequence: number;
  end_sequence: number;
  printed_count: number;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Customer {
  id: string;
  customer_name: string;
  business_name: string;
  business_type: BusinessType;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  website: string | null;
  google_business_url: string | null;
  notes: string | null;
  status: "active" | "archived";
  owner_profile_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface MenuCategoryItem {
  id: string;
  name: string;
  price: string;
  description?: string;
  image_url?: string;
  is_veg?: boolean;
  is_available?: boolean;
}

export interface MenuCategory {
  id: string;
  name: string;
  items: MenuCategoryItem[];
}

export interface DigitalMenuContent {
  restaurant_phone?: string;
  whatsapp_number?: string;
  google_maps_url?: string;
  instagram_url?: string;
  currency?: string;
  categories: MenuCategory[];
}

export interface DigitalBusinessCardContent {
  full_name?: string;
  designation?: string;
  company?: string;
  phone?: string;
  email?: string;
  whatsapp?: string;
  linkedin?: string;
  instagram?: string;
  website?: string;
  bio?: string;
}

export interface GoogleReviewContent {
  google_review_url?: string;
  headline?: string;
  subheadline?: string;
}

export interface LandingPageContent {
  menu?: DigitalMenuContent;
  business_card?: DigitalBusinessCardContent;
  google_review?: GoogleReviewContent;
}

export interface LandingPage {
  id: string;
  slug: string;
  title: string;
  business_name: string;
  business_description: string | null;
  logo_url: string | null;
  cover_image_url: string | null;
  brand_color: string;
  accent_color: string;
  background_theme: LandingTheme;
  card_type: CardType;
  content_json: LandingPageContent;
  is_published: boolean;
  customer_id: string | null;
  created_by: string | null;
  view_count: number;
  created_at: string;
  updated_at: string;
  buttons?: LandingPageButton[];
  customer?: Pick<Customer, "id" | "business_name" | "customer_name"> | null;
}

export interface LandingPageButton {
  id: string;
  landing_page_id: string;
  button_type: ButtonType;
  label: string;
  url: string;
  icon: string | null;
  sort_order: number;
  is_visible: boolean;
  click_count: number;
  created_at: string;
  updated_at: string;
}

export interface Card {
  id: string;
  card_code: string;
  batch_id: string | null;
  customer_id: string | null;
  card_type: CardType;
  status: CardStatus;
  permanent_url: string;
  nfc_tracking_url: string;
  nfc_status: NfcStatus;
  is_printed: boolean;
  printed_at: string | null;
  activated_at: string | null;
  sold_at: string | null;
  qr_options: {
    fg_color?: string;
    bg_color?: string;
    include_label?: boolean;
    include_logo?: boolean;
  };
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  batch?: Pick<CardBatch, "id" | "batch_code" | "name"> | null;
  customer?: Pick<Customer, "id" | "customer_name" | "business_name" | "business_type"> | null;
  active_destination?: CardDestination | null;
}

export interface CardDestination {
  id: string;
  card_id: string;
  destination_type: "external_url" | "landing_page";
  destination_url: string | null;
  landing_page_id: string | null;
  is_active: boolean;
  require_confirmation: boolean;
  metadata: Record<string, unknown>;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
  landing_page?: Pick<LandingPage, "id" | "slug" | "title" | "business_name"> | null;
}

export interface CardScanEvent {
  id: string;
  card_id: string;
  card_code: string;
  customer_id: string | null;
  event_type: "qr_scan" | "nfc_tap" | "direct_visit" | "redirect" | "landing_view";
  traffic_source: "qr" | "nfc" | "direct";
  device_type: "mobile" | "tablet" | "desktop" | "unknown";
  browser: string | null;
  os: string | null;
  referrer: string | null;
  visitor_hash: string | null;
  landing_page_id: string | null;
  scanned_at: string;
}

export interface CardActivityLog {
  id: string;
  card_id: string | null;
  card_code: string | null;
  customer_id: string | null;
  actor_id: string | null;
  action: string;
  summary: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface Order {
  id: string;
  order_number: string;
  customer_id: string;
  status: OrderStatus;
  payment_status: PaymentStatus;
  delivery_status: DeliveryStatus;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  notes: string | null;
  ordered_at: string;
  created_at: string;
  updated_at: string;
  customer?: Customer | null;
  items?: OrderItem[];
  payments?: Payment[];
  invoices?: Invoice[];
}

export interface OrderItem {
  id: string;
  order_id: string;
  card_id: string | null;
  card_type: string;
  description: string;
  quantity: number;
  unit_price: number;
  discount: number;
  line_total: number;
  card?: Pick<Card, "id" | "card_code"> | null;
}

export interface Payment {
  id: string;
  order_id: string;
  customer_id: string;
  amount: number;
  payment_method: PaymentMethod;
  status: PaymentStatus;
  reference_number: string | null;
  paid_at: string;
  notes: string | null;
}

export interface Invoice {
  id: string;
  invoice_number: string;
  order_id: string;
  customer_id: string;
  issue_date: string;
  due_date: string | null;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  amount_paid: number;
  status: "unpaid" | "paid" | "partially_paid" | "refunded" | "void";
  notes: string | null;
  created_at: string;
  customer?: Customer | null;
  order?: Order | null;
}

export interface PlatformSettings {
  id: number;
  platform_name: string;
  logo_url: string | null;
  primary_domain: string;
  qr_foreground_color: string;
  qr_background_color: string;
  qr_include_logo: boolean;
  default_landing_theme: LandingTheme;
  card_id_prefix: string;
  default_card_type: CardType;
  require_redirect_confirmation: boolean;
  track_analytics: boolean;
  anonymize_visitors: boolean;
  currency_code: string;
  currency_symbol: string;
  business_address: string | null;
  business_email: string | null;
  business_phone: string | null;
}
