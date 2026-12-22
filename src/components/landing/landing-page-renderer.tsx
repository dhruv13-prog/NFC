"use client";

import React from "react";
import {
  Globe,
  MessageCircle,
  Phone,
  Instagram,
  Star,
  MapPin,
  UtensilsCrossed,
  Calendar,
  Linkedin,
  Mail,
  ExternalLink,
  Download,
  UserCheck,
} from "lucide-react";
import { NfcLogo } from "@/components/brand/nfc-logo";
import { cn } from "@/lib/utils";
import type {
  ButtonType,
  LandingPage,
  LandingPageButton,
  LandingTheme,
} from "@/types/database";

const THEME_STYLES: Record<
  LandingTheme,
  {
    wrapper: string;
    card: string;
    heading: string;
    muted: string;
    button: string;
  }
> = {
  minimal_light: {
    wrapper: "bg-slate-50 text-slate-950",
    card: "bg-white border-slate-200/90 shadow-sm",
    heading: "text-slate-950",
    muted: "text-slate-500",
    button:
      "bg-white border-slate-200 text-slate-900 hover:bg-slate-50 shadow-xs",
  },
  slate_dark: {
    wrapper: "bg-slate-950 text-white",
    card: "bg-slate-900 border-slate-800 shadow-lg",
    heading: "text-white",
    muted: "text-slate-400",
    button:
      "bg-slate-800/90 border-slate-700 text-white hover:bg-slate-800",
  },
  warm_cafe: {
    wrapper: "bg-[#FAF6F1] text-stone-900",
    card: "bg-white border-stone-200 shadow-sm",
    heading: "text-stone-900",
    muted: "text-stone-500",
    button:
      "bg-white border-stone-200 text-stone-900 hover:bg-stone-50 shadow-xs",
  },
  indigo_glass: {
    wrapper:
      "bg-gradient-to-b from-indigo-50 via-white to-slate-50 text-slate-950",
    card: "bg-white/90 border-indigo-100 shadow-md backdrop-blur",
    heading: "text-slate-950",
    muted: "text-slate-500",
    button:
      "bg-white border-indigo-100 text-slate-900 hover:border-indigo-300 shadow-xs",
  },
  emerald_fresh: {
    wrapper:
      "bg-gradient-to-b from-emerald-50 via-white to-slate-50 text-slate-950",
    card: "bg-white border-emerald-100 shadow-sm",
    heading: "text-slate-950",
    muted: "text-slate-500",
    button:
      "bg-white border-emerald-100 text-slate-900 hover:border-emerald-300 shadow-xs",
  },
};

function getButtonIcon(type: ButtonType) {
  switch (type) {
    case "website":
      return Globe;
    case "whatsapp":
      return MessageCircle;
    case "phone":
      return Phone;
    case "instagram":
      return Instagram;
    case "google_review":
      return Star;
    case "google_maps":
      return MapPin;
    case "digital_menu":
      return UtensilsCrossed;
    case "booking":
      return Calendar;
    case "linkedin":
      return Linkedin;
    case "email":
      return Mail;
    default:
      return ExternalLink;
  }
}

interface LandingPageRendererProps {
  page: LandingPage;
  buttons: LandingPageButton[];
  isPreview?: boolean;
}

export function LandingPageRenderer({
  page,
  buttons,
  isPreview = false,
}: LandingPageRendererProps) {
  const theme = THEME_STYLES[page.background_theme] || THEME_STYLES.minimal_light;
  const visibleButtons = buttons
    .filter((b) => b.is_visible)
    .sort((a, b) => a.sort_order - b.sort_order);

  const menu = page.content_json?.menu;
  const businessCard = page.content_json?.business_card;
  const googleReview = page.content_json?.google_review;

  function trackClick(buttonId: string) {
    if (isPreview || !buttonId || buttonId.startsWith("draft-")) return;
    fetch(`/api/landing/${encodeURIComponent(page.slug)}/click`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ buttonId }),
    }).catch(() => {});
  }

  return (
    <div className={cn("min-h-full w-full px-4 py-8", theme.wrapper)}>
      <div className="mx-auto max-w-md space-y-5">
        {/* Header Card */}
        <div
          className={cn(
            "overflow-hidden rounded-3xl border p-6 text-center",
            theme.card
          )}
        >
          <div
            className="mx-auto mb-4 h-1.5 w-16 rounded-full"
            style={{ backgroundColor: page.brand_color || "#4F46E5" }}
          />
          {page.logo_url ? (
            <img
              src={page.logo_url}
              alt={page.business_name}
              className="mx-auto mb-4 h-20 w-20 rounded-2xl border border-slate-200/80 object-cover shadow-xs"
            />
          ) : (
            <div
              className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl text-xl font-bold text-white shadow-sm"
              style={{ backgroundColor: page.brand_color || "#4F46E5" }}
            >
              {(page.business_name || "N").slice(0, 1).toUpperCase()}
            </div>
          )}

          <h1 className={cn("text-xl font-semibold tracking-tight", theme.heading)}>
            {page.business_name}
          </h1>
          {page.business_description && (
            <p className={cn("mt-2 text-sm leading-relaxed", theme.muted)}>
              {page.business_description}
            </p>
          )}
        </div>

        {/* Google Review Featured Card */}
        {page.card_type === "google_review" &&
          googleReview?.google_review_url && (
            <div
              className={cn(
                "rounded-2xl border p-5 text-center",
                theme.card
              )}
            >
              <div className="flex justify-center gap-1 text-amber-400">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star key={i} className="h-5 w-5 fill-current" />
                ))}
              </div>
              <h2 className={cn("mt-3 text-base font-semibold", theme.heading)}>
                {googleReview.headline || "Enjoyed your visit?"}
              </h2>
              <p className={cn("mt-1 text-xs", theme.muted)}>
                {googleReview.subheadline ||
                  "Tap below to leave us a quick Google review."}
              </p>
              <a
                href={googleReview.google_review_url}
                target={isPreview ? undefined : "_blank"}
                rel="noopener noreferrer"
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95"
                style={{ backgroundColor: page.brand_color || "#4F46E5" }}
              >
                <Star className="h-4 w-4 fill-current" />
                Leave a Google Review
              </a>
            </div>
          )}

        {/* Digital Business Card Section */}
        {page.card_type === "digital_business_card" && businessCard && (
          <div className={cn("rounded-2xl border p-5 space-y-4", theme.card)}>
            <div className="flex items-start gap-3">
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white"
                style={{ backgroundColor: page.brand_color || "#4F46E5" }}
              >
                <UserCheck className="h-5 w-5" />
              </div>
              <div>
                <p className={cn("text-base font-semibold", theme.heading)}>
                  {businessCard.full_name || page.business_name}
                </p>
                {(businessCard.designation || businessCard.company) && (
                  <p className={cn("text-xs", theme.muted)}>
                    {[businessCard.designation, businessCard.company]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
              </div>
            </div>

            {businessCard.bio && (
              <p className={cn("text-xs leading-relaxed", theme.muted)}>
                {businessCard.bio}
              </p>
            )}

            <div className="grid grid-cols-2 gap-2 text-xs">
              {businessCard.phone && (
                <a
                  href={`tel:${businessCard.phone}`}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 font-medium",
                    theme.button
                  )}
                >
                  <Phone className="h-3.5 w-3.5" />
                  Call
                </a>
              )}
              {businessCard.email && (
                <a
                  href={`mailto:${businessCard.email}`}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 font-medium",
                    theme.button
                  )}
                >
                  <Mail className="h-3.5 w-3.5" />
                  Email
                </a>
              )}
              {businessCard.whatsapp && (
                <a
                  href={`https://wa.me/${businessCard.whatsapp.replace(/[^0-9]/g, "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 font-medium",
                    theme.button
                  )}
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  WhatsApp
                </a>
              )}
              {businessCard.linkedin && (
                <a
                  href={businessCard.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 font-medium",
                    theme.button
                  )}
                >
                  <Linkedin className="h-3.5 w-3.5" />
                  LinkedIn
                </a>
              )}
            </div>

            {!isPreview && (
              <a
                href={`/api/vcard/${encodeURIComponent(page.slug)}`}
                className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-sm"
                style={{ backgroundColor: page.brand_color || "#4F46E5" }}
              >
                <Download className="h-4 w-4" />
                Save Contact (vCard)
              </a>
            )}
          </div>
        )}

        {/* Digital Menu Section */}
        {page.card_type === "digital_menu" && menu && (
          <div className="space-y-4">
            {/* Restaurant quick contact bar */}
            {(menu.restaurant_phone ||
              menu.whatsapp_number ||
              menu.google_maps_url ||
              menu.instagram_url) && (
              <div className="grid grid-cols-2 gap-2">
                {menu.restaurant_phone && (
                  <a
                    href={`tel:${menu.restaurant_phone}`}
                    className={cn(
                      "flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-medium",
                      theme.button
                    )}
                  >
                    <Phone className="h-3.5 w-3.5" />
                    Call Restaurant
                  </a>
                )}
                {menu.whatsapp_number && (
                  <a
                    href={`https://wa.me/${menu.whatsapp_number.replace(/[^0-9]/g, "")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn(
                      "flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-medium",
                      theme.button
                    )}
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    WhatsApp Order
                  </a>
                )}
                {menu.google_maps_url && (
                  <a
                    href={menu.google_maps_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn(
                      "flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-medium",
                      theme.button
                    )}
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    Directions
                  </a>
                )}
                {menu.instagram_url && (
                  <a
                    href={menu.instagram_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn(
                      "flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-medium",
                      theme.button
                    )}
                  >
                    <Instagram className="h-3.5 w-3.5" />
                    Instagram
                  </a>
                )}
              </div>
            )}

            {/* Categories & Items */}
            {(menu.categories || []).map((cat) => (
              <div
                key={cat.id}
                className={cn("rounded-2xl border p-4 space-y-3", theme.card)}
              >
                <h2
                  className="text-sm font-semibold uppercase tracking-wider"
                  style={{ color: page.brand_color || "#4F46E5" }}
                >
                  {cat.name}
                </h2>
                <div className="divide-y divide-slate-100">
                  {cat.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0 flex-1">
                        <p className={cn("text-sm font-medium", theme.heading)}>
                          {item.name}
                        </p>
                        {item.description && (
                          <p className={cn("mt-0.5 text-xs", theme.muted)}>
                            {item.description}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <span
                          className={cn(
                            "text-sm font-semibold",
                            theme.heading
                          )}
                        >
                          {menu.currency || "₹"}
                          {item.price}
                        </span>
                        {item.image_url && (
                          <img
                            src={item.image_url}
                            alt={item.name}
                            className="h-12 w-12 rounded-lg object-cover border border-slate-200"
                          />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Custom Link Buttons */}
        {visibleButtons.length > 0 && (
          <div className="space-y-2.5">
            {visibleButtons.map((btn) => {
              const Icon = getButtonIcon(btn.button_type);
              return (
                <a
                  key={btn.id}
                  href={isPreview ? undefined : btn.url}
                  target={isPreview ? undefined : "_blank"}
                  rel="noopener noreferrer"
                  onClick={() => trackClick(btn.id)}
                  className={cn(
                    "flex w-full items-center justify-between rounded-2xl border px-4 py-3.5 text-sm font-medium transition-transform active:scale-[0.99]",
                    theme.button
                  )}
                >
                  <span className="flex items-center gap-3">
                    <span
                      className="flex h-8 w-8 items-center justify-center rounded-xl text-white"
                      style={{ backgroundColor: page.brand_color || "#4F46E5" }}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span>{btn.label}</span>
                  </span>
                  <ExternalLink className={cn("h-4 w-4", theme.muted)} />
                </a>
              );
            })}
          </div>
        )}

        {/* Brand Footer */}
        <div className="pt-4 text-center">
          <div className="inline-flex items-center justify-center opacity-75">
            <NfcLogo
              size="sm"
              inverted={page.background_theme === "slate_dark"}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
