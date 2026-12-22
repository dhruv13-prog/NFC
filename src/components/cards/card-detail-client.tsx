"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Copy,
  Download,
  ExternalLink,
  Nfc,
  CheckCircle2,
  KeyRound,
  Trash2,
  Save,
  Smartphone,
  ShieldAlert,
  History,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Card as UiCard,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { QrPreview } from "@/components/qr/qr-preview";
import { downloadQrPng, downloadQrSvg } from "@/lib/qr-export";
import {
  CARD_STATUS_META,
  CARD_TYPE_LABELS,
  NFC_STATUS_META,
  formatDateTime,
} from "@/lib/utils";
import type {
  Card,
  CardActivityLog,
  CardDestination,
  CardStatus,
  CardType,
  Customer,
  LandingPage,
  NfcStatus,
} from "@/types/database";

interface CardDetailClientProps {
  card: Card;
  activeDestination: CardDestination | null;
  customers: Pick<Customer, "id" | "business_name" | "customer_name">[];
  landingPages: Pick<LandingPage, "id" | "slug" | "title" | "business_name">[];
  logs: CardActivityLog[];
  scanCount: number;
}

interface WebNfcWriter {
  write: (message: {
    records: Array<{ recordType: string; data: string }>;
  }) => Promise<void>;
}

export function CardDetailClient({
  card: initialCard,
  activeDestination,
  customers,
  landingPages,
  logs,
  scanCount,
}: CardDetailClientProps) {
  const router = useRouter();

  const [card, setCard] = useState<Card>(initialCard);
  const [cardType, setCardType] = useState<CardType>(initialCard.card_type);
  const [status, setStatus] = useState<CardStatus>(initialCard.status);
  const [customerId, setCustomerId] = useState<string>(
    initialCard.customer_id || ""
  );
  const [destType, setDestType] = useState<"external_url" | "landing_page">(
    activeDestination?.destination_type || "external_url"
  );
  const [destUrl, setDestUrl] = useState<string>(
    activeDestination?.destination_url || ""
  );
  const [landingPageId, setLandingPageId] = useState<string>(
    activeDestination?.landing_page_id || ""
  );
  const [requireConfirmation, setRequireConfirmation] = useState<boolean>(
    activeDestination?.require_confirmation ?? false
  );
  const [notes, setNotes] = useState<string>(initialCard.notes || "");
  const [saving, setSaving] = useState(false);

  // Web NFC capability check
  const [webNfcSupported, setWebNfcSupported] = useState(false);
  const [writingNfc, setWritingNfc] = useState(false);
  const [updatingNfc, setUpdatingNfc] = useState(false);

  // One-time setup token
  const [issuedToken, setIssuedToken] = useState<{
    token: string;
    expiresAt: string;
  } | null>(null);
  const [issuingToken, setIssuingToken] = useState(false);

  // Delete confirm
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setWebNfcSupported(typeof window !== "undefined" && "NDEFReader" in window);
  }, []);

  function copyText(text: string, label: string) {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied`);
  }

  async function handleSaveConfiguration(overrideStatus?: CardStatus) {
    setSaving(true);
    try {
      const targetStatus = overrideStatus || status;
      const payload: Record<string, unknown> = {
        card_type: cardType,
        status: targetStatus,
        customer_id: customerId || null,
        notes: notes || null,
      };

      const hasDestInput =
        (destType === "external_url" && destUrl.trim().length > 0) ||
        (destType === "landing_page" && landingPageId.length > 0);

      if (hasDestInput) {
        payload.destination_type = destType;
        payload.destination_url =
          destType === "external_url" ? destUrl.trim() : null;
        payload.landing_page_id =
          destType === "landing_page" ? landingPageId : null;
        payload.require_confirmation = requireConfirmation;
      } else if (targetStatus === "activated") {
        toast.error(
          "Configure a destination URL or landing page before activating"
        );
        setSaving(false);
        return;
      }

      const res = await fetch(`/api/admin/cards/${card.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to save card configuration");
        return;
      }

      setStatus(targetStatus);
      setCard((prev) => ({
        ...prev,
        card_type: cardType,
        status: targetStatus,
        customer_id: customerId || null,
        notes: notes || null,
      }));
      toast.success("Card configuration saved");
      router.refresh();
    } catch {
      toast.error("Failed to save configuration");
    } finally {
      setSaving(false);
    }
  }

  async function handleNfcStatusChange(nextNfcStatus: NfcStatus) {
    setUpdatingNfc(true);
    try {
      const res = await fetch(`/api/admin/cards/${card.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nfc_status: nextNfcStatus }),
      });
      if (!res.ok) {
        const d = await res.json();
        toast.error(d.error || "Failed to update NFC status");
        return;
      }
      setCard((prev) => ({ ...prev, nfc_status: nextNfcStatus }));
      toast.success(`NFC status updated to ${NFC_STATUS_META[nextNfcStatus].label}`);
      router.refresh();
    } catch {
      toast.error("Failed to update NFC status");
    } finally {
      setUpdatingNfc(false);
    }
  }

  async function handleWebNfcWrite(useNfcTrackingUrl: boolean) {
    if (!webNfcSupported) return;
    setWritingNfc(true);
    try {
      const NDEFReaderCtor = (
        window as unknown as { NDEFReader: new () => WebNfcWriter }
      ).NDEFReader;
      const ndef = new NDEFReaderCtor();
      const targetUrl = useNfcTrackingUrl
        ? card.nfc_tracking_url
        : card.permanent_url;
      await ndef.write({
        records: [{ recordType: "url", data: targetUrl }],
      });
      toast.success("NDEF URL written to NFC tag! Marking card as Written.");
      await handleNfcStatusChange("written");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? `NFC write failed: ${err.message}`
          : "Could not write NFC tag. Ensure NFC is enabled and hold the tag steady."
      );
    } finally {
      setWritingNfc(false);
    }
  }

  async function handleIssueActivationToken() {
    setIssuingToken(true);
    try {
      const res = await fetch(`/api/admin/cards/${card.id}/activation-token`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not issue token");
        return;
      }
      setIssuedToken(data);
      toast.success("One-time activation token generated");
      router.refresh();
    } catch {
      toast.error("Failed to issue activation token");
    } finally {
      setIssuingToken(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/cards/${card.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Delete failed");
        setDeleting(false);
        return;
      }
      toast.success(`Card ${card.card_code} deleted`);
      router.push("/admin/cards");
      router.refresh();
    } catch {
      toast.error("Failed to delete card");
      setDeleting(false);
    }
  }

  const statusMeta = CARD_STATUS_META[status];
  const nfcMeta = NFC_STATUS_META[card.nfc_status];
  const canDelete = !["activated", "sold"].includes(card.status);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" asChild>
            <Link href="/admin/cards">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="font-mono text-2xl font-semibold tracking-tight text-slate-950">
                {card.card_code}
              </h1>
              <span
                className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusMeta.badgeClass}`}
              >
                {statusMeta.label}
              </span>
              <span
                className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${nfcMeta.badgeClass}`}
              >
                NFC: {nfcMeta.label}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Total recorded scans/visits: <strong>{scanCount}</strong> · Created{" "}
              {formatDateTime(card.created_at)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href={`/c/${card.card_code}`} target="_blank">
              <ExternalLink className="h-4 w-4" />
              Test Live QR Route
            </Link>
          </Button>
          {status !== "activated" && (
            <Button
              size="sm"
              onClick={() => handleSaveConfiguration("activated")}
              disabled={saving}
            >
              <CheckCircle2 className="h-4 w-4" />
              Save & Activate
            </Button>
          )}
          {status === "activated" && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleSaveConfiguration("deactivated")}
              disabled={saving}
            >
              Deactivate
            </Button>
          )}
          {canDelete && (
            <Button
              variant="destructive"
              size="sm"
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left column: QR Preview + URLs + Activation Token */}
        <div className="space-y-6 lg:col-span-4">
          <UiCard>
            <CardHeader>
              <CardTitle>Permanent QR Code</CardTitle>
              <CardDescription>
                Encodes the immutable platform redirect URL
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col items-center text-center">
              <QrPreview
                url={card.permanent_url}
                cardCode={card.card_code}
                sizeClass="h-48 w-48"
                options={{
                  fgColor: card.qr_options?.fg_color,
                  bgColor: card.qr_options?.bg_color,
                  includeLogo: card.qr_options?.include_logo,
                }}
              />
              <div className="mt-4 flex w-full gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="flex-1"
                  onClick={() =>
                    downloadQrPng(card.card_code, card.permanent_url, {
                      fgColor: card.qr_options?.fg_color,
                      bgColor: card.qr_options?.bg_color,
                      includeLogo: card.qr_options?.include_logo,
                      includeLabel: true,
                    })
                  }
                >
                  <Download className="h-3.5 w-3.5" />
                  PNG
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="flex-1"
                  onClick={() =>
                    downloadQrSvg(card.card_code, card.permanent_url, {
                      fgColor: card.qr_options?.fg_color,
                      bgColor: card.qr_options?.bg_color,
                      includeLogo: card.qr_options?.include_logo,
                    })
                  }
                >
                  <Download className="h-3.5 w-3.5" />
                  SVG
                </Button>
              </div>

              <div className="mt-4 w-full space-y-2.5 text-left">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Permanent QR URL
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText(card.permanent_url, "QR URL")}
                      className="text-indigo-600 hover:text-indigo-800"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="mt-1 break-all font-mono text-[11px] text-slate-800">
                    {card.permanent_url}
                  </p>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Dedicated NFC Tracking URL
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText(card.nfc_tracking_url, "NFC URL")}
                      className="text-indigo-600 hover:text-indigo-800"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="mt-1 break-all font-mono text-[11px] text-slate-800">
                    {card.nfc_tracking_url}
                  </p>
                </div>
              </div>
            </CardContent>
          </UiCard>

          {/* One-Time Activation Token */}
          <UiCard>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <KeyRound className="h-4 w-4 text-indigo-600" />
                One-Time Setup Token
              </CardTitle>
              <CardDescription>
                Allows secure single-use setup at /setup/{card.card_code} without
                sharing your admin login.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={handleIssueActivationToken}
                disabled={issuingToken}
              >
                {issuingToken ? "Generating..." : "Generate One-Time Setup Link"}
              </Button>
              {issuedToken && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs">
                  <p className="font-medium text-amber-900">
                    Copy now (shown once):
                  </p>
                  <p className="mt-1 break-all font-mono text-[11px] text-amber-800">
                    {`${typeof window !== "undefined" ? window.location.origin : ""}/setup/${card.card_code}?token=${issuedToken.token}`}
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-2 w-full bg-white"
                    onClick={() =>
                      copyText(
                        `${window.location.origin}/setup/${card.card_code}?token=${issuedToken.token}`,
                        "Setup link"
                      )
                    }
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy Setup Link
                  </Button>
                </div>
              )}
            </CardContent>
          </UiCard>
        </div>

        {/* Right column: Destination Config + NFC Programming + Activity Log */}
        <div className="space-y-6 lg:col-span-8">
          <UiCard>
            <CardHeader>
              <CardTitle>Dynamic Destination & Assignment</CardTitle>
              <CardDescription>
                Update where {card.card_code} routes visitors without reprinting
                the physical card.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label>Card Type</Label>
                  <Select
                    value={cardType}
                    onChange={(e) => setCardType(e.target.value as CardType)}
                  >
                    {Object.entries(CARD_TYPE_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Lifecycle Status</Label>
                  <Select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as CardStatus)}
                  >
                    {Object.entries(CARD_STATUS_META).map(([k, meta]) => (
                      <option key={k} value={k}>
                        {meta.label}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Assigned Business Customer</Label>
                  <Select
                    value={customerId}
                    onChange={(e) => setCustomerId(e.target.value)}
                  >
                    <option value="">— Unassigned —</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.business_name} ({c.customer_name})
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                <Label>Destination Mode</Label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setDestType("external_url")}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                      destType === "external_url"
                        ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                        : "border-slate-200 bg-white text-slate-600"
                    }`}
                  >
                    External URL (Google Review / Website)
                  </button>
                  <button
                    type="button"
                    onClick={() => setDestType("landing_page")}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                      destType === "landing_page"
                        ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                        : "border-slate-200 bg-white text-slate-600"
                    }`}
                  >
                    Smart Landing Page (/p/[slug])
                  </button>
                </div>

                {destType === "external_url" ? (
                  <div className="mt-3 space-y-1.5">
                    <Label htmlFor="destUrl">Destination URL</Label>
                    <Input
                      id="destUrl"
                      type="url"
                      placeholder="https://g.page/r/your-business/review"
                      value={destUrl}
                      onChange={(e) => setDestUrl(e.target.value)}
                    />
                  </div>
                ) : (
                  <div className="mt-3 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="landingPageSelect">Landing Page</Label>
                      <Link
                        href="/admin/landing-pages"
                        className="text-xs font-medium text-indigo-600 hover:underline"
                      >
                        + Create Landing Page
                      </Link>
                    </div>
                    <Select
                      id="landingPageSelect"
                      value={landingPageId}
                      onChange={(e) => setLandingPageId(e.target.value)}
                    >
                      <option value="">Select a landing page...</option>
                      {landingPages.map((lp) => (
                        <option key={lp.id} value={lp.id}>
                          {lp.business_name} — /p/{lp.slug}
                        </option>
                      ))}
                    </Select>
                  </div>
                )}

                <div className="mt-3 flex items-center justify-between pt-2">
                  <div>
                    <p className="text-xs font-medium text-slate-800">
                      Show redirect confirmation screen
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Displays a brief branded handoff page before redirecting
                    </p>
                  </div>
                  <Switch
                    checked={requireConfirmation}
                    onCheckedChange={setRequireConfirmation}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="notes">Internal Notes</Label>
                <Textarea
                  id="notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional manufacturing or customer notes..."
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  onClick={() => handleSaveConfiguration()}
                  disabled={saving}
                >
                  <Save className="h-4 w-4" />
                  {saving ? "Saving..." : "Save Configuration"}
                </Button>
              </div>
            </CardContent>
          </UiCard>

          {/* NFC Card Programming Module */}
          <UiCard>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Nfc className="h-5 w-5 text-indigo-600" />
                    NFC Card Programming Workflow
                  </CardTitle>
                  <CardDescription>
                    Write the permanent URL as an NDEF URI record so smartphone
                    taps open the same backend destination as the QR code.
                  </CardDescription>
                </div>
                <Badge variant="outline">
                  {NFC_STATUS_META[card.nfc_status].label}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700">
                <p className="font-semibold text-slate-900">
                  Recommended NDEF Payload (with NFC traffic attribution):
                </p>
                <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
                  <code className="break-all font-mono text-[11px] text-indigo-700">
                    {card.nfc_tracking_url}
                  </code>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      copyText(card.nfc_tracking_url, "NFC tracking URL")
                    }
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                </div>
                <p className="mt-2 text-[11px] text-slate-500">
                  Using <code className="font-mono">?src=nfc</code> allows NFC
                  Code Analytics to accurately separate NFC taps from QR scans
                  while routing to the exact same destination.
                </p>
              </div>

              {webNfcSupported ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-900">
                    <Smartphone className="h-4 w-4" />
                    Web NFC Detected on This Device
                  </div>
                  <p className="mt-1 text-xs text-emerald-800">
                    Hold an NTAG213/215/216 card near your device&apos;s NFC antenna
                    and tap below to write the NDEF URI record directly.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      disabled={writingNfc}
                      onClick={() => handleWebNfcWrite(true)}
                    >
                      <Nfc className="h-4 w-4" />
                      {writingNfc
                        ? "Tap NFC Card Now..."
                        : "Write NFC Tracking URL"}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={writingNfc}
                      onClick={() => handleWebNfcWrite(false)}
                    >
                      Write Base QR URL
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="flex items-start gap-2.5">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <div className="text-xs text-slate-600">
                      <p className="font-semibold text-slate-900">
                        Desktop / iOS Browser Detected (Web NFC Unavailable)
                      </p>
                      <p className="mt-1 leading-relaxed">
                        Web browsers on desktop and iOS cannot directly write to
                        NFC chips. Use an Android Chrome device for direct Web NFC
                        writing, or use an external writer app (such as{" "}
                        <strong>NFC Tools</strong> on iOS/Android) to write the
                        URL record above, then mark the card&apos;s progress below.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button
                  variant={card.nfc_status === "written" ? "default" : "outline"}
                  size="sm"
                  disabled={updatingNfc}
                  onClick={() => handleNfcStatusChange("written")}
                >
                  Mark NFC Written
                </Button>
                <Button
                  variant={card.nfc_status === "tested" ? "default" : "outline"}
                  size="sm"
                  disabled={updatingNfc}
                  onClick={() => handleNfcStatusChange("tested")}
                >
                  Mark NFC Tested
                </Button>
                <Button
                  variant={card.nfc_status === "ready" ? "default" : "outline"}
                  size="sm"
                  disabled={updatingNfc}
                  onClick={() => handleNfcStatusChange("ready")}
                >
                  Mark Ready for Sale
                </Button>
              </div>
            </CardContent>
          </UiCard>

          {/* Complete Card History */}
          <UiCard>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <History className="h-4 w-4 text-slate-500" />
                Card History & Audit Log
              </CardTitle>
            </CardHeader>
            <CardContent>
              {logs.length === 0 ? (
                <p className="text-xs text-slate-500">No history entries yet.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {logs.map((log) => (
                    <div
                      key={log.id}
                      className="flex flex-col justify-between gap-1 py-2.5 sm:flex-row sm:items-center"
                    >
                      <div className="flex items-center gap-2.5">
                        <Badge variant="secondary" className="font-mono text-[10px]">
                          {log.action}
                        </Badge>
                        <span className="text-xs text-slate-700">
                          {log.summary}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {formatDateTime(log.created_at)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </UiCard>
        </div>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={`Delete ${card.card_code}?`}
        description="This permanently removes an unactivated inventory card. Activated or sold cards cannot be deleted."
        confirmLabel="Delete Card"
        destructive
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
