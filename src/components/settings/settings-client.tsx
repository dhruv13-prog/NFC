"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Save, Lock, Upload } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Card as UiCard,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CARD_TYPE_LABELS } from "@/lib/utils";
import type {
  CardType,
  LandingTheme,
  PlatformSettings,
  Profile,
} from "@/types/database";

interface SettingsClientProps {
  settings: PlatformSettings;
  profile: Profile;
}

export function SettingsClient({ settings, profile }: SettingsClientProps) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [updatingPwd, setUpdatingPwd] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [form, setForm] = useState({
    platform_name: settings.platform_name || "NFC Code",
    logo_url: settings.logo_url || "",
    primary_domain: settings.primary_domain || "http://localhost:3000",
    qr_foreground_color: settings.qr_foreground_color || "#0F172A",
    qr_background_color: settings.qr_background_color || "#FFFFFF",
    qr_include_logo: settings.qr_include_logo ?? false,
    default_landing_theme:
      (settings.default_landing_theme as LandingTheme) || "minimal_light",
    card_id_prefix: settings.card_id_prefix || "NFC",
    default_card_type:
      (settings.default_card_type as CardType) || "website_redirect",
    require_redirect_confirmation:
      settings.require_redirect_confirmation ?? false,
    track_analytics: settings.track_analytics ?? true,
    anonymize_visitors: settings.anonymize_visitors ?? true,
    currency_code: settings.currency_code || "INR",
    currency_symbol: settings.currency_symbol || "₹",
    business_address: settings.business_address || "",
    business_email: settings.business_email || "",
    business_phone: settings.business_phone || "",
    profile_full_name: profile.full_name || "",
    profile_phone: profile.phone || "",
    profile_organization: profile.organization_name || "",
  });

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not save settings");
        return;
      }
      toast.success("Platform and profile settings saved");
      router.refresh();
    } catch {
      toast.error("Failed to save settings");
    } finally {
      setSaving(false);
    }
  }

  async function handleLogoUpload(file: File) {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("folder", "platform");
    const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Upload failed");
      return;
    }
    setForm((prev) => ({ ...prev, logo_url: data.url }));
    toast.success("Platform logo uploaded");
  }

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error("Password must be at least 8 characters");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }
    setUpdatingPwd(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) {
        toast.error(error.message);
        return;
      }
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Password updated");
    } catch {
      toast.error("Could not update password");
    } finally {
      setUpdatingPwd(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-950">
          Admin Settings
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Configure platform branding, permanent QR domain, defaults, analytics
          privacy, and your admin account.
        </p>
      </div>

      <form onSubmit={handleSaveSettings} className="space-y-6">
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Platform & Domain */}
          <UiCard>
            <CardHeader>
              <CardTitle>Platform & Domain Configuration</CardTitle>
              <CardDescription>
                Controls permanent URLs generated for QR codes and NFC chips
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Platform Name</Label>
                  <Input
                    value={form.platform_name}
                    onChange={(e) =>
                      setForm({ ...form, platform_name: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Card ID Prefix</Label>
                  <Input
                    value={form.card_id_prefix}
                    maxLength={12}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        card_id_prefix: e.target.value.toUpperCase(),
                      })
                    }
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Primary Platform Domain (no trailing slash)</Label>
                <Input
                  type="url"
                  placeholder="https://nfccode.com"
                  value={form.primary_domain}
                  onChange={(e) =>
                    setForm({ ...form, primary_domain: e.target.value })
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label>Platform Logo URL</Label>
                <div className="flex gap-2">
                  <Input
                    value={form.logo_url}
                    onChange={(e) =>
                      setForm({ ...form, logo_url: e.target.value })
                    }
                    placeholder="https://..."
                  />
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50">
                    <Upload className="h-3.5 w-3.5" />
                    Upload
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleLogoUpload(f);
                      }}
                    />
                  </label>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Default Card Type</Label>
                  <Select
                    value={form.default_card_type}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        default_card_type: e.target.value as CardType,
                      })
                    }
                  >
                    {Object.entries(CARD_TYPE_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Default Landing Theme</Label>
                  <Select
                    value={form.default_landing_theme}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        default_landing_theme: e.target.value as LandingTheme,
                      })
                    }
                  >
                    <option value="minimal_light">Minimal Light</option>
                    <option value="slate_dark">Slate Dark</option>
                    <option value="warm_cafe">Warm Café</option>
                    <option value="indigo_glass">Indigo Glass</option>
                    <option value="emerald_fresh">Emerald Fresh</option>
                  </Select>
                </div>
              </div>
            </CardContent>
          </UiCard>

          {/* QR Branding & Analytics */}
          <UiCard>
            <CardHeader>
              <CardTitle>QR Code Branding & Analytics</CardTitle>
              <CardDescription>
                Default QR appearance and scan privacy options
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>QR Foreground Color</Label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={form.qr_foreground_color}
                      onChange={(e) =>
                        setForm({ ...form, qr_foreground_color: e.target.value })
                      }
                      className="h-9 w-11 rounded border border-slate-200 p-0.5"
                    />
                    <Input
                      value={form.qr_foreground_color}
                      onChange={(e) =>
                        setForm({ ...form, qr_foreground_color: e.target.value })
                      }
                      className="font-mono text-xs"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>QR Background Color</Label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={form.qr_background_color}
                      onChange={(e) =>
                        setForm({ ...form, qr_background_color: e.target.value })
                      }
                      className="h-9 w-11 rounded border border-slate-200 p-0.5"
                    />
                    <Input
                      value={form.qr_background_color}
                      onChange={(e) =>
                        setForm({ ...form, qr_background_color: e.target.value })
                      }
                      className="font-mono text-xs"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-800">
                    Include center NFC emblem by default
                  </span>
                  <Switch
                    checked={form.qr_include_logo}
                    onCheckedChange={(v) =>
                      setForm({ ...form, qr_include_logo: v })
                    }
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-800">
                    Enable scan & tap analytics tracking
                  </span>
                  <Switch
                    checked={form.track_analytics}
                    onCheckedChange={(v) =>
                      setForm({ ...form, track_analytics: v })
                    }
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-800">
                    Anonymize visitors with daily rotating hash
                  </span>
                  <Switch
                    checked={form.anonymize_visitors}
                    onCheckedChange={(v) =>
                      setForm({ ...form, anonymize_visitors: v })
                    }
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-800">
                    Require redirect confirmation globally
                  </span>
                  <Switch
                    checked={form.require_redirect_confirmation}
                    onCheckedChange={(v) =>
                      setForm({ ...form, require_redirect_confirmation: v })
                    }
                  />
                </div>
              </div>
            </CardContent>
          </UiCard>

          {/* Billing / Invoice Business Info */}
          <UiCard>
            <CardHeader>
              <CardTitle>Invoice & Currency Configuration</CardTitle>
              <CardDescription>
                Printed on generated PDF invoices
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Currency Code</Label>
                  <Input
                    value={form.currency_code}
                    onChange={(e) =>
                      setForm({ ...form, currency_code: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label>Currency Symbol</Label>
                  <Input
                    value={form.currency_symbol}
                    onChange={(e) =>
                      setForm({ ...form, currency_symbol: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Business Email</Label>
                  <Input
                    type="email"
                    value={form.business_email}
                    onChange={(e) =>
                      setForm({ ...form, business_email: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label>Business Phone</Label>
                  <Input
                    value={form.business_phone}
                    onChange={(e) =>
                      setForm({ ...form, business_phone: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label>Business Address</Label>
                <Textarea
                  rows={2}
                  value={form.business_address}
                  onChange={(e) =>
                    setForm({ ...form, business_address: e.target.value })
                  }
                />
              </div>
            </CardContent>
          </UiCard>

          {/* Admin Profile */}
          <UiCard>
            <CardHeader>
              <CardTitle>Administrator Profile</CardTitle>
              <CardDescription>
                Signed in as {profile.email}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1">
                <Label>Full Name</Label>
                <Input
                  value={form.profile_full_name}
                  onChange={(e) =>
                    setForm({ ...form, profile_full_name: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Phone</Label>
                <Input
                  value={form.profile_phone}
                  onChange={(e) =>
                    setForm({ ...form, profile_phone: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Organization Name</Label>
                <Input
                  value={form.profile_organization}
                  onChange={(e) =>
                    setForm({ ...form, profile_organization: e.target.value })
                  }
                />
              </div>
            </CardContent>
          </UiCard>
        </div>

        <div className="flex justify-end">
          <Button type="submit" size="lg" disabled={saving}>
            <Save className="h-4 w-4" />
            {saving ? "Saving Settings..." : "Save All Settings"}
          </Button>
        </div>
      </form>

      {/* Password Management */}
      <UiCard>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Lock className="h-4 w-4 text-indigo-600" />
            Password Management
          </CardTitle>
          <CardDescription>
            Update your administrator sign-in password
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handlePasswordChange}
            className="grid max-w-2xl gap-3 sm:grid-cols-3"
          >
            <Input
              type="password"
              placeholder="New password (min 8 chars)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <Input
              type="password"
              placeholder="Confirm password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
            <Button type="submit" variant="outline" disabled={updatingPwd}>
              {updatingPwd ? "Updating..." : "Update Password"}
            </Button>
          </form>
        </CardContent>
      </UiCard>
    </div>
  );
}
