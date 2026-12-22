import { z } from "zod";

/**
 * Validates that a redirect target URL uses only http: or https:
 * and does not carry embedded credentials or dangerous schemes.
 */
export function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return false;
    }
    if (parsed.username || parsed.password) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Validates safe button action URLs (http/https, tel:, mailto:) for landing pages.
 */
export function isSafeActionUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("tel:") || trimmed.startsWith("mailto:")) {
    return trimmed.length > 4 && !/[\r\n<>]/.test(trimmed);
  }
  return isSafeHttpUrl(trimmed);
}

export const safeHttpUrlSchema = z
  .string()
  .trim()
  .min(1, "URL is required")
  .refine(isSafeHttpUrl, {
    message: "URL must be a valid http:// or https:// address",
  });

export const optionalSafeHttpUrlSchema = z
  .string()
  .trim()
  .optional()
  .or(z.literal(""))
  .refine((val) => !val || isSafeHttpUrl(val), {
    message: "Must be a valid http:// or https:// URL",
  });

export const cardTypeSchema = z.enum([
  "google_review",
  "digital_menu",
  "digital_business_card",
  "website_redirect",
  "custom_link",
  "landing_page",
]);

export const cardStatusSchema = z.enum([
  "generated",
  "printed",
  "blank",
  "configured",
  "activated",
  "nfc_written",
  "tested",
  "ready_for_sale",
  "sold",
  "suspended",
  "deactivated",
  "archived",
]);

export const generateBatchSchema = z.object({
  batch_name: z.string().trim().min(2, "Batch name is required").max(120),
  quantity: z.coerce.number().int().min(1).max(1000),
  card_type: cardTypeSchema.default("website_redirect"),
  prefix: z
    .string()
    .trim()
    .min(1)
    .max(12)
    .regex(/^[A-Za-z0-9]+$/, "Prefix must be alphanumeric")
    .default("NFC"),
  notes: z.string().trim().max(500).optional(),
  fg_color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default("#0F172A"),
  bg_color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default("#FFFFFF"),
  include_label: z.boolean().default(true),
  include_logo: z.boolean().default(false),
});

export const activateCardSchema = z
  .object({
    card_type: cardTypeSchema,
    customer_id: z.string().uuid().optional().nullable(),
    destination_type: z.enum(["external_url", "landing_page"]),
    destination_url: z.string().trim().optional().nullable(),
    landing_page_id: z.string().uuid().optional().nullable(),
    require_confirmation: z.boolean().default(false),
    activate_now: z.boolean().default(true),
    notes: z.string().trim().max(500).optional().nullable(),
    activation_token: z.string().trim().optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.destination_type === "external_url") {
      if (!data.destination_url || !isSafeHttpUrl(data.destination_url)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["destination_url"],
          message: "Provide a valid http:// or https:// destination URL",
        });
      }
    } else if (data.destination_type === "landing_page") {
      if (!data.landing_page_id) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["landing_page_id"],
          message: "Select a landing page",
        });
      }
    }
  });

export const customerSchema = z.object({
  customer_name: z.string().trim().min(2, "Customer name is required").max(120),
  business_name: z.string().trim().min(2, "Business name is required").max(150),
  business_type: z.enum([
    "Restaurant",
    "Café",
    "Hotel",
    "Retail Store",
    "Salon",
    "Supplier",
    "Professional",
    "Other",
  ]),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  email: z.string().trim().email("Invalid email").optional().or(z.literal("")),
  address: z.string().trim().max(250).optional().or(z.literal("")),
  city: z.string().trim().max(80).optional().or(z.literal("")),
  state: z.string().trim().max(80).optional().or(z.literal("")),
  website: optionalSafeHttpUrlSchema,
  google_business_url: optionalSafeHttpUrlSchema,
  notes: z.string().trim().max(1000).optional().or(z.literal("")),
});
