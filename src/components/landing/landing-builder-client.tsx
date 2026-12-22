"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  PanelsTopLeft,
  Eye,
  EyeOff,
  ArrowUp,
  ArrowDown,
  Trash2,
  ExternalLink,
  Save,
  Upload,
  Smartphone,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Card as UiCard,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { LandingPageRenderer } from "@/components/landing/landing-page-renderer";
import { CARD_TYPE_LABELS, slugify } from "@/lib/utils";
import type {
  ButtonType,
  CardType,
  Customer,
  LandingPage,
  LandingPageButton,
  LandingPageContent,
  LandingTheme,
  MenuCategory,
} from "@/types/database";

const BUTTON_TYPE_OPTIONS: { value: ButtonType; label: string }[] = [
  { value: "website", label: "Website" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "phone", label: "Phone" },
  { value: "instagram", label: "Instagram" },
  { value: "google_review", label: "Google Review" },
  { value: "google_maps", label: "Google Maps" },
  { value: "digital_menu", label: "Digital Menu" },
  { value: "booking", label: "Booking Link" },
  { value: "linkedin", label: "LinkedIn" },
  { value: "email", label: "Email" },
  { value: "custom", label: "Custom Link" },
];

const THEME_OPTIONS: { value: LandingTheme; label: string }[] = [
  { value: "minimal_light", label: "Minimal Light" },
  { value: "slate_dark", label: "Slate Dark" },
  { value: "warm_cafe", label: "Warm Café" },
  { value: "indigo_glass", label: "Indigo Glass" },
  { value: "emerald_fresh", label: "Emerald Fresh" },
];

interface DraftButton {
  id: string;
  button_type: ButtonType;
  label: string;
  url: string;
  sort_order: number;
  is_visible: boolean;
}

interface LandingBuilderClientProps {
  initialPages: LandingPage[];
  customers: Pick<Customer, "id" | "business_name" | "customer_name">[];
  defaultTheme: LandingTheme;
}

function makeEmptyDraft(defaultTheme: LandingTheme) {
  return {
    id: null as string | null,
    slug: "",
    title: "",
    business_name: "",
    business_description: "",
    logo_url: "",
    brand_color: "#4F46E5",
    accent_color: "#0F172A",
    background_theme: defaultTheme,
    card_type: "landing_page" as CardType,
    is_published: true,
    customer_id: "",
    content_json: {
      google_review: {
        google_review_url: "",
        headline: "Enjoyed your experience?",
        subheadline: "Tap below to leave us a quick Google review.",
      },
      business_card: {
        full_name: "",
        designation: "",
        company: "",
        phone: "",
        email: "",
        whatsapp: "",
        linkedin: "",
        website: "",
        bio: "",
      },
      menu: {
        restaurant_phone: "",
        whatsapp_number: "",
        google_maps_url: "",
        instagram_url: "",
        currency: "₹",
        categories: [
          {
            id: "cat-1",
            name: "Signature Specials",
            items: [
              {
                id: "item-1",
                name: "House Espresso",
                price: "180",
                description: "Single origin double shot over velvet microfoam",
                image_url: "",
              },
            ],
          },
        ] as MenuCategory[],
      },
    } as LandingPageContent,
    buttons: [
      {
        id: "draft-1",
        button_type: "website" as ButtonType,
        label: "Visit Our Website",
        url: "https://example.com",
        sort_order: 0,
        is_visible: true,
      },
    ] as DraftButton[],
  };
}

export function LandingBuilderClient({
  initialPages,
  customers,
  defaultTheme,
}: LandingBuilderClientProps) {
  const router = useRouter();
  const [pages, setPages] = useState<LandingPage[]>(initialPages);
  const [mode, setMode] = useState<"list" | "editor">("list");
  const [draft, setDraft] = useState(() => makeEmptyDraft(defaultTheme));
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<LandingPage | null>(null);
  const [deleting, setDeleting] = useState(false);

  function startCreate() {
    setDraft(makeEmptyDraft(defaultTheme));
    setMode("editor");
  }

  function startEdit(page: LandingPage) {
    const empty = makeEmptyDraft(defaultTheme);
    setDraft({
      id: page.id,
      slug: page.slug,
      title: page.title,
      business_name: page.business_name,
      business_description: page.business_description || "",
      logo_url: page.logo_url || "",
      brand_color: page.brand_color || "#4F46E5",
      accent_color: page.accent_color || "#0F172A",
      background_theme: page.background_theme || defaultTheme,
      card_type: page.card_type || "landing_page",
      is_published: page.is_published,
      customer_id: page.customer_id || "",
      content_json: {
        google_review: {
          ...empty.content_json.google_review,
          ...(page.content_json?.google_review || {}),
        },
        business_card: {
          ...empty.content_json.business_card,
          ...(page.content_json?.business_card || {}),
        },
        menu: {
          ...empty.content_json.menu,
          ...(page.content_json?.menu || {}),
          categories:
            page.content_json?.menu?.categories ||
            empty.content_json.menu!.categories,
        },
      },
      buttons: (page.buttons ?? [])
        .sort((a, b) => a.sort_order - b.sort_order)
        .map((b) => ({
          id: b.id,
          button_type: b.button_type,
          label: b.label,
          url: b.url,
          sort_order: b.sort_order,
          is_visible: b.is_visible,
        })),
    });
    setMode("editor");
  }

  async function handleFileUpload(
    file: File,
    folder: string,
    onDone: (url: string) => void
  ) {
    setUploadingLogo(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", folder);
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Upload failed");
        return;
      }
      onDone(data.url);
      toast.success("Image uploaded");
    } catch {
      toast.error("Failed to upload image");
    } finally {
      setUploadingLogo(false);
    }
  }

  function addButton() {
    setDraft((prev) => ({
      ...prev,
      buttons: [
        ...prev.buttons,
        {
          id: `draft-${Date.now()}`,
          button_type: "website",
          label: "New Link",
          url: "https://",
          sort_order: prev.buttons.length,
          is_visible: true,
        },
      ],
    }));
  }

  function moveButton(index: number, dir: -1 | 1) {
    const target = index + dir;
    if (target < 0 || target >= draft.buttons.length) return;
    const copy = [...draft.buttons];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    setDraft({
      ...draft,
      buttons: copy.map((b, i) => ({ ...b, sort_order: i })),
    });
  }

  function addMenuCategory() {
    const cats = draft.content_json.menu?.categories || [];
    setDraft({
      ...draft,
      content_json: {
        ...draft.content_json,
        menu: {
          ...draft.content_json.menu,
          categories: [
            ...cats,
            {
              id: `cat-${Date.now()}`,
              name: "New Category",
              items: [],
            },
          ],
        },
      },
    });
  }

  function addMenuItem(catId: string) {
    const cats = (draft.content_json.menu?.categories || []).map((c) =>
      c.id === catId
        ? {
            ...c,
            items: [
              ...c.items,
              {
                id: `item-${Date.now()}`,
                name: "Menu Item",
                price: "100",
                description: "",
                image_url: "",
              },
            ],
          }
        : c
    );
    setDraft({
      ...draft,
      content_json: {
        ...draft.content_json,
        menu: { ...draft.content_json.menu, categories: cats },
      },
    });
  }

  async function handleSave() {
    if (!draft.business_name.trim() || !draft.slug.trim()) {
      toast.error("Business name and URL slug are required");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        slug: slugify(draft.slug),
        title: draft.title.trim() || draft.business_name.trim(),
        business_name: draft.business_name.trim(),
        business_description: draft.business_description.trim() || null,
        logo_url: draft.logo_url.trim() || null,
        cover_image_url: null,
        brand_color: draft.brand_color,
        accent_color: draft.accent_color,
        background_theme: draft.background_theme,
        card_type: draft.card_type,
        content_json: draft.content_json,
        is_published: draft.is_published,
        customer_id: draft.customer_id || null,
        buttons: draft.buttons.map((b, i) => ({
          button_type: b.button_type,
          label: b.label,
          url: b.url,
          sort_order: i,
          is_visible: b.is_visible,
        })),
      };

      const url = draft.id
        ? `/api/admin/landing-pages/${draft.id}`
        : "/api/admin/landing-pages";
      const method = draft.id ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to save landing page");
        return;
      }

      const saved = data.landingPage as LandingPage;
      setPages((prev) => {
        const exists = prev.some((p) => p.id === saved.id);
        return exists
          ? prev.map((p) => (p.id === saved.id ? saved : p))
          : [saved, ...prev];
      });
      toast.success("Landing page saved");
      setMode("list");
      router.refresh();
    } catch {
      toast.error("Network error saving landing page");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/landing-pages/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const d = await res.json();
        toast.error(d.error || "Delete failed");
        setDeleting(false);
        return;
      }
      setPages((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      toast.success("Landing page deleted");
      setDeleteTarget(null);
      router.refresh();
    } catch {
      toast.error("Failed to delete landing page");
    } finally {
      setDeleting(false);
    }
  }

  const previewPage: LandingPage = {
    id: draft.id || "preview",
    slug: draft.slug || "preview",
    title: draft.title || draft.business_name || "Business Name",
    business_name: draft.business_name || "Your Business Name",
    business_description: draft.business_description || null,
    logo_url: draft.logo_url || null,
    cover_image_url: null,
    brand_color: draft.brand_color,
    accent_color: draft.accent_color,
    background_theme: draft.background_theme,
    card_type: draft.card_type,
    content_json: draft.content_json,
    is_published: draft.is_published,
    customer_id: draft.customer_id || null,
    created_by: null,
    view_count: 0,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  const previewButtons: LandingPageButton[] = draft.buttons.map((b, i) => ({
    ...b,
    landing_page_id: "preview",
    icon: null,
    click_count: 0,
    sort_order: i,
    created_at: "",
    updated_at: "",
  }));

  if (mode === "list") {
    return (
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-950">
              Landing Page Builder
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Build mobile-first Digital Menus, Business Cards, Google Review
              hubs, and smart link pages.
            </p>
          </div>
          <Button onClick={startCreate}>
            <Plus className="h-4 w-4" />
            Create Landing Page
          </Button>
        </div>

        {pages.length === 0 ? (
          <EmptyState
            icon={PanelsTopLeft}
            title="No landing pages created yet"
            description="Build a hosted landing page for a restaurant menu, digital business card, or multi-link hub and attach it to any NFC card."
            action={
              <Button onClick={startCreate}>
                <Plus className="h-4 w-4" />
                Create First Landing Page
              </Button>
            }
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {pages.map((page) => (
              <UiCard
                key={page.id}
                className="flex flex-col justify-between p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div
                        className="flex h-10 w-10 items-center justify-center rounded-xl text-sm font-bold text-white"
                        style={{ backgroundColor: page.brand_color }}
                      >
                        {page.business_name.slice(0, 1).toUpperCase()}
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-slate-950">
                          {page.business_name}
                        </h3>
                        <p className="font-mono text-[11px] text-slate-500">
                          /p/{page.slug}
                        </p>
                      </div>
                    </div>
                    <Badge
                      variant={page.is_published ? "success" : "secondary"}
                    >
                      {page.is_published ? "Published" : "Draft"}
                    </Badge>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <Badge variant="outline">
                      {CARD_TYPE_LABELS[page.card_type]}
                    </Badge>
                    <span>{page.view_count} views</span>
                    <span>· {(page.buttons ?? []).length} buttons</span>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3">
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => startEdit(page)}
                    >
                      Edit Builder
                    </Button>
                    <Button variant="ghost" size="icon" asChild>
                      <Link href={`/p/${page.slug}`} target="_blank">
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setDeleteTarget(page)}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                  </Button>
                </div>
              </UiCard>
            ))}
          </div>
        )}

        <ConfirmDialog
          open={!!deleteTarget}
          onOpenChange={(open) => !open && setDeleteTarget(null)}
          title={`Delete "${deleteTarget?.business_name}"?`}
          description="Cards pointing to this landing page will need a new destination assigned."
          confirmLabel="Delete Page"
          destructive
          loading={deleting}
          onConfirm={handleDelete}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950">
            {draft.id ? `Edit: ${draft.business_name}` : "New Landing Page"}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Permanent public URL:{" "}
            <span className="font-mono text-indigo-700">
              /p/{slugify(draft.slug) || "your-slug"}
            </span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setMode("list")}>
            Back to List
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save Landing Page"}
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Builder Form */}
        <div className="space-y-5 lg:col-span-7">
          <UiCard>
            <CardHeader>
              <CardTitle>Brand & Page Identity</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Business Name *</Label>
                  <Input
                    value={draft.business_name}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraft((prev) => ({
                        ...prev,
                        business_name: val,
                        title: prev.title || val,
                        slug: prev.id ? prev.slug : slugify(val),
                      }));
                    }}
                    placeholder="Spice Garden Bistro"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Permanent URL Slug *</Label>
                  <Input
                    value={draft.slug}
                    onChange={(e) =>
                      setDraft({ ...draft, slug: slugify(e.target.value) })
                    }
                    placeholder="spice-garden-bistro"
                    className="font-mono text-xs"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Card Experience Template</Label>
                  <Select
                    value={draft.card_type}
                    onChange={(e) =>
                      setDraft({ ...draft, card_type: e.target.value as CardType })
                    }
                  >
                    <option value="landing_page">Smart Landing Page</option>
                    <option value="digital_menu">Digital Menu Card</option>
                    <option value="digital_business_card">
                      Digital Business Card (with vCard)
                    </option>
                    <option value="google_review">Google Review Card</option>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Customer (Optional)</Label>
                  <Select
                    value={draft.customer_id}
                    onChange={(e) =>
                      setDraft({ ...draft, customer_id: e.target.value })
                    }
                  >
                    <option value="">— Unassigned —</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.business_name}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Description / Tagline</Label>
                <Textarea
                  rows={2}
                  value={draft.business_description}
                  onChange={(e) =>
                    setDraft({ ...draft, business_description: e.target.value })
                  }
                  placeholder="Authentic wood-fired pizzas, artisan coffee, and evening cocktails."
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label>Theme</Label>
                  <Select
                    value={draft.background_theme}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        background_theme: e.target.value as LandingTheme,
                      })
                    }
                  >
                    {THEME_OPTIONS.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Brand Accent</Label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={draft.brand_color}
                      onChange={(e) =>
                        setDraft({ ...draft, brand_color: e.target.value })
                      }
                      className="h-9 w-11 cursor-pointer rounded border border-slate-200 p-0.5"
                    />
                    <Input
                      value={draft.brand_color}
                      onChange={(e) =>
                        setDraft({ ...draft, brand_color: e.target.value })
                      }
                      className="font-mono text-xs"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Published</Label>
                  <div className="flex h-9 items-center gap-2.5">
                    <Switch
                      checked={draft.is_published}
                      onCheckedChange={(v) =>
                        setDraft({ ...draft, is_published: v })
                      }
                    />
                    <span className="text-xs text-slate-600">
                      {draft.is_published ? "Live" : "Hidden"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Business Logo URL or Upload</Label>
                <div className="flex gap-2">
                  <Input
                    placeholder="https://... or upload logo"
                    value={draft.logo_url}
                    onChange={(e) =>
                      setDraft({ ...draft, logo_url: e.target.value })
                    }
                  />
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingLogo ? "..." : "Upload"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) {
                          handleFileUpload(f, "logos", (url) =>
                            setDraft((prev) => ({ ...prev, logo_url: url }))
                          );
                        }
                      }}
                    />
                  </label>
                </div>
              </div>
            </CardContent>
          </UiCard>

          {/* Conditional Card Type Content */}
          {draft.card_type === "google_review" && (
            <UiCard>
              <CardHeader>
                <CardTitle>Google Review Configuration</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-1.5">
                  <Label>Google Review Link *</Label>
                  <Input
                    type="url"
                    placeholder="https://g.page/r/..."
                    value={draft.content_json.google_review?.google_review_url || ""}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        content_json: {
                          ...draft.content_json,
                          google_review: {
                            ...draft.content_json.google_review,
                            google_review_url: e.target.value,
                          },
                        },
                      })
                    }
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Headline</Label>
                    <Input
                      value={draft.content_json.google_review?.headline || ""}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          content_json: {
                            ...draft.content_json,
                            google_review: {
                              ...draft.content_json.google_review,
                              headline: e.target.value,
                            },
                          },
                        })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Subheadline</Label>
                    <Input
                      value={draft.content_json.google_review?.subheadline || ""}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          content_json: {
                            ...draft.content_json,
                            google_review: {
                              ...draft.content_json.google_review,
                              subheadline: e.target.value,
                            },
                          },
                        })
                      }
                    />
                  </div>
                </div>
              </CardContent>
            </UiCard>
          )}

          {draft.card_type === "digital_business_card" && (
            <UiCard>
              <CardHeader>
                <CardTitle>Digital Business Card & vCard</CardTitle>
                <CardDescription>
                  Visitors can save these contact fields directly as a .vcf contact.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Full Name</Label>
                  <Input
                    value={draft.content_json.business_card?.full_name || ""}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        content_json: {
                          ...draft.content_json,
                          business_card: {
                            ...draft.content_json.business_card,
                            full_name: e.target.value,
                          },
                        },
                      })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label>Designation</Label>
                  <Input
                    value={draft.content_json.business_card?.designation || ""}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        content_json: {
                          ...draft.content_json,
                          business_card: {
                            ...draft.content_json.business_card,
                            designation: e.target.value,
                          },
                        },
                      })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label>Company</Label>
                  <Input
                    value={draft.content_json.business_card?.company || ""}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        content_json: {
                          ...draft.content_json,
                          business_card: {
                            ...draft.content_json.business_card,
                            company: e.target.value,
                          },
                        },
                      })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label>Phone</Label>
                  <Input
                    value={draft.content_json.business_card?.phone || ""}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        content_json: {
                          ...draft.content_json,
                          business_card: {
                            ...draft.content_json.business_card,
                            phone: e.target.value,
                          },
                        },
                      })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label>Email</Label>
                  <Input
                    value={draft.content_json.business_card?.email || ""}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        content_json: {
                          ...draft.content_json,
                          business_card: {
                            ...draft.content_json.business_card,
                            email: e.target.value,
                          },
                        },
                      })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label>WhatsApp Number</Label>
                  <Input
                    value={draft.content_json.business_card?.whatsapp || ""}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        content_json: {
                          ...draft.content_json,
                          business_card: {
                            ...draft.content_json.business_card,
                            whatsapp: e.target.value,
                          },
                        },
                      })
                    }
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label>LinkedIn URL</Label>
                  <Input
                    value={draft.content_json.business_card?.linkedin || ""}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        content_json: {
                          ...draft.content_json,
                          business_card: {
                            ...draft.content_json.business_card,
                            linkedin: e.target.value,
                          },
                        },
                      })
                    }
                  />
                </div>
              </CardContent>
            </UiCard>
          )}

          {draft.card_type === "digital_menu" && (
            <UiCard>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Digital Menu Builder</CardTitle>
                  <CardDescription>
                    Add restaurant contacts, categories, food items, and prices
                  </CardDescription>
                </div>
                <Button variant="outline" size="sm" onClick={addMenuCategory}>
                  <Plus className="h-3.5 w-3.5" />
                  Add Category
                </Button>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    placeholder="Restaurant Phone"
                    value={draft.content_json.menu?.restaurant_phone || ""}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        content_json: {
                          ...draft.content_json,
                          menu: {
                            ...draft.content_json.menu,
                            categories: draft.content_json.menu?.categories || [],
                            restaurant_phone: e.target.value,
                          },
                        },
                      })
                    }
                  />
                  <Input
                    placeholder="WhatsApp Number"
                    value={draft.content_json.menu?.whatsapp_number || ""}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        content_json: {
                          ...draft.content_json,
                          menu: {
                            ...draft.content_json.menu,
                            categories: draft.content_json.menu?.categories || [],
                            whatsapp_number: e.target.value,
                          },
                        },
                      })
                    }
                  />
                  <Input
                    placeholder="Google Maps URL"
                    value={draft.content_json.menu?.google_maps_url || ""}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        content_json: {
                          ...draft.content_json,
                          menu: {
                            ...draft.content_json.menu,
                            categories: draft.content_json.menu?.categories || [],
                            google_maps_url: e.target.value,
                          },
                        },
                      })
                    }
                  />
                  <Input
                    placeholder="Instagram URL"
                    value={draft.content_json.menu?.instagram_url || ""}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        content_json: {
                          ...draft.content_json,
                          menu: {
                            ...draft.content_json.menu,
                            categories: draft.content_json.menu?.categories || [],
                            instagram_url: e.target.value,
                          },
                        },
                      })
                    }
                  />
                </div>

                {(draft.content_json.menu?.categories || []).map((cat) => (
                  <div
                    key={cat.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Input
                        value={cat.name}
                        onChange={(e) => {
                          const val = e.target.value;
                          const cats = (
                            draft.content_json.menu?.categories || []
                          ).map((c) => (c.id === cat.id ? { ...c, name: val } : c));
                          setDraft({
                            ...draft,
                            content_json: {
                              ...draft.content_json,
                              menu: { ...draft.content_json.menu, categories: cats },
                            },
                          });
                        }}
                        className="font-semibold"
                      />
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => addMenuItem(cat.id)}
                      >
                        + Item
                      </Button>
                    </div>

                    {cat.items.map((item) => (
                      <div
                        key={item.id}
                        className="grid gap-2 rounded-lg border border-slate-200 bg-white p-2.5 sm:grid-cols-12"
                      >
                        <Input
                          className="sm:col-span-5"
                          placeholder="Item name"
                          value={item.name}
                          onChange={(e) => {
                            const val = e.target.value;
                            const cats = (
                              draft.content_json.menu?.categories || []
                            ).map((c) =>
                              c.id === cat.id
                                ? {
                                    ...c,
                                    items: c.items.map((it) =>
                                      it.id === item.id ? { ...it, name: val } : it
                                    ),
                                  }
                                : c
                            );
                            setDraft({
                              ...draft,
                              content_json: {
                                ...draft.content_json,
                                menu: { ...draft.content_json.menu, categories: cats },
                              },
                            });
                          }}
                        />
                        <Input
                          className="sm:col-span-2"
                          placeholder="Price"
                          value={item.price}
                          onChange={(e) => {
                            const val = e.target.value;
                            const cats = (
                              draft.content_json.menu?.categories || []
                            ).map((c) =>
                              c.id === cat.id
                                ? {
                                    ...c,
                                    items: c.items.map((it) =>
                                      it.id === item.id ? { ...it, price: val } : it
                                    ),
                                  }
                                : c
                            );
                            setDraft({
                              ...draft,
                              content_json: {
                                ...draft.content_json,
                                menu: { ...draft.content_json.menu, categories: cats },
                              },
                            });
                          }}
                        />
                        <Input
                          className="sm:col-span-4"
                          placeholder="Description"
                          value={item.description || ""}
                          onChange={(e) => {
                            const val = e.target.value;
                            const cats = (
                              draft.content_json.menu?.categories || []
                            ).map((c) =>
                              c.id === cat.id
                                ? {
                                    ...c,
                                    items: c.items.map((it) =>
                                      it.id === item.id
                                        ? { ...it, description: val }
                                        : it
                                    ),
                                  }
                                : c
                            );
                            setDraft({
                              ...draft,
                              content_json: {
                                ...draft.content_json,
                                menu: { ...draft.content_json.menu, categories: cats },
                              },
                            });
                          }}
                        />
                        <Button
                          variant="ghost"
                          size="icon"
                          className="sm:col-span-1"
                          onClick={() => {
                            const cats = (
                              draft.content_json.menu?.categories || []
                            ).map((c) =>
                              c.id === cat.id
                                ? {
                                    ...c,
                                    items: c.items.filter(
                                      (it) => it.id !== item.id
                                    ),
                                  }
                                : c
                            );
                            setDraft({
                              ...draft,
                              content_json: {
                                ...draft.content_json,
                                menu: { ...draft.content_json.menu, categories: cats },
                              },
                            });
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                        </Button>
                      </div>
                    ))}
                  </div>
                ))}
              </CardContent>
            </UiCard>
          )}

          {/* Action Buttons */}
          <UiCard>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Action Buttons</CardTitle>
                <CardDescription>
                  Order, toggle visibility, and customize links
                </CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={addButton}>
                <Plus className="h-3.5 w-3.5" />
                Add Button
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {draft.buttons.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No buttons added yet. Click &ldquo;Add Button&rdquo; above.
                </p>
              ) : (
                draft.buttons.map((btn, idx) => (
                  <div
                    key={btn.id}
                    className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3 sm:grid-cols-12"
                  >
                    <Select
                      className="sm:col-span-3"
                      value={btn.button_type}
                      onChange={(e) => {
                        const copy = [...draft.buttons];
                        copy[idx] = {
                          ...btn,
                          button_type: e.target.value as ButtonType,
                        };
                        setDraft({ ...draft, buttons: copy });
                      }}
                    >
                      {BUTTON_TYPE_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </Select>
                    <Input
                      className="sm:col-span-3"
                      placeholder="Label"
                      value={btn.label}
                      onChange={(e) => {
                        const copy = [...draft.buttons];
                        copy[idx] = { ...btn, label: e.target.value };
                        setDraft({ ...draft, buttons: copy });
                      }}
                    />
                    <Input
                      className="sm:col-span-4"
                      placeholder="https://... or tel:+91..."
                      value={btn.url}
                      onChange={(e) => {
                        const copy = [...draft.buttons];
                        copy[idx] = { ...btn, url: e.target.value };
                        setDraft({ ...draft, buttons: copy });
                      }}
                    />
                    <div className="flex items-center justify-end gap-1 sm:col-span-2">
                      <button
                        type="button"
                        onClick={() => moveButton(idx, -1)}
                        className="rounded p-1 text-slate-500 hover:bg-slate-200"
                        title="Move up"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveButton(idx, 1)}
                        className="rounded p-1 text-slate-500 hover:bg-slate-200"
                        title="Move down"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const copy = [...draft.buttons];
                          copy[idx] = { ...btn, is_visible: !btn.is_visible };
                          setDraft({ ...draft, buttons: copy });
                        }}
                        className="rounded p-1 text-slate-500 hover:bg-slate-200"
                        title="Toggle visibility"
                      >
                        {btn.is_visible ? (
                          <Eye className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <EyeOff className="h-3.5 w-3.5 text-slate-400" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            buttons: draft.buttons.filter((_, i) => i !== idx),
                          })
                        }
                        className="rounded p-1 text-rose-500 hover:bg-rose-50"
                        title="Remove"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </UiCard>
        </div>

        {/* Live Mobile Preview */}
        <div className="lg:col-span-5">
          <div className="sticky top-20 space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Smartphone className="h-4 w-4 text-indigo-600" />
                Live Mobile Preview
              </span>
              {draft.id && draft.slug && (
                <Link
                  href={`/p/${draft.slug}`}
                  target="_blank"
                  className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline"
                >
                  Open Live URL
                  <ExternalLink className="h-3 w-3" />
                </Link>
              )}
            </div>
            <div className="mx-auto w-full max-w-[380px] overflow-hidden rounded-[2.2rem] border-[8px] border-slate-900 bg-white shadow-2xl">
              <div className="h-[640px] overflow-y-auto">
                <LandingPageRenderer
                  page={previewPage}
                  buttons={previewButtons}
                  isPreview
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
