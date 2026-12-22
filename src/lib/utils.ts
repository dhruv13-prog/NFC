import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import type { CardStatus, CardType, NfcStatus } from "@/types/database";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getAppUrl(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  if (typeof window !== "undefined") {
    return window.location.origin;
  }
  return "http://localhost:3000";
}

export function formatCurrency(amount: number, symbol = "₹"): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${symbol}${safe.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDate(dateString: string | null | undefined): string {
  if (!dateString) return "—";
  const d = new Date(dateString);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function formatDateTime(dateString: string | null | undefined): string {
  if (!dateString) return "—";
  const d = new Date(dateString);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const CARD_TYPE_LABELS: Record<CardType, string> = {
  google_review: "Google Review Card",
  digital_menu: "Digital Menu Card",
  digital_business_card: "Digital Business Card",
  website_redirect: "Website Redirect Card",
  custom_link: "Custom Link Card",
  landing_page: "Smart Landing Page",
};

export const CARD_STATUS_META: Record<
  CardStatus,
  { label: string; badgeClass: string }
> = {
  generated: {
    label: "Generated",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
  },
  printed: {
    label: "Printed",
    badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
  },
  blank: {
    label: "Blank / Unassigned",
    badgeClass: "bg-zinc-100 text-zinc-700 border-zinc-200",
  },
  configured: {
    label: "Configured",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  activated: {
    label: "Activated",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  nfc_written: {
    label: "NFC Written",
    badgeClass: "bg-violet-50 text-violet-700 border-violet-200",
  },
  tested: {
    label: "Tested",
    badgeClass: "bg-cyan-50 text-cyan-700 border-cyan-200",
  },
  ready_for_sale: {
    label: "Ready for Sale",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
  },
  sold: {
    label: "Sold",
    badgeClass: "bg-green-50 text-green-700 border-green-200",
  },
  suspended: {
    label: "Suspended",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
  },
  deactivated: {
    label: "Deactivated",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
  },
  archived: {
    label: "Archived",
    badgeClass: "bg-neutral-100 text-neutral-500 border-neutral-200",
  },
};

export const NFC_STATUS_META: Record<
  NfcStatus,
  { label: string; badgeClass: string }
> = {
  not_written: {
    label: "Not Written",
    badgeClass: "bg-slate-100 text-slate-600 border-slate-200",
  },
  written: {
    label: "NFC Written",
    badgeClass: "bg-violet-50 text-violet-700 border-violet-200",
  },
  tested: {
    label: "Tested",
    badgeClass: "bg-cyan-50 text-cyan-700 border-cyan-200",
  },
  ready: {
    label: "Ready for Sale",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
};

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

export function escapeCsvCell(value: unknown): string {
  const str = String(value ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
